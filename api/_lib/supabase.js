import { createClient } from '@supabase/supabase-js';

export const FREE_CATEGORIES = new Set(['movie', 'series', 'plan']);

export const ALL_CATEGORIES = new Set([
  'movie',
  'series',
  'plan',
  'videogame',
  'boardgame',
  'travel',
  'food',
  'book',
  'music',
  'challenge',
  'wishlist',
]);

let cachedClient = null;

function readEnvClean(name) {
  return String(process.env[name] || '').trim();
}

export function getSupabaseUrl() {
  return (readEnvClean('SUPABASE_URL') || readEnvClean('VITE_SUPABASE_URL')).replace(/\/+$/, '');
}

function describeJwtKey(key) {
  if (!key) return 'vacia';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('eyJ')) {
    const parts = key.split('.');
    if (parts.length === 3) {
      try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return `legacy_jwt(role=${payload.role || '?'},ref=${payload.ref || '?'})`;
      } catch {
        return 'legacy_jwt(ilegible)';
      }
    }
    return 'legacy_jwt(malformado)';
  }
  return 'otro_formato';
}

export function getSupabaseAdmin() {
  if (cachedClient) return cachedClient;

  const url = getSupabaseUrl();
  const serviceKey = readEnvClean('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceKey) {
    throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.');
  }

  const keyType = describeJwtKey(serviceKey);
  if (keyType.includes('publishable') || keyType.includes('role=anon')) {
    console.warn('[supabase] AVISO: SUPABASE_SERVICE_ROLE_KEY parece una clave pública:', keyType);
  }

  cachedClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return cachedClient;
}

export function getUserSupabaseClient(req) {
  const url = getSupabaseUrl();
  const apiKey =
    readEnvClean('SUPABASE_ANON_KEY') ||
    readEnvClean('VITE_SUPABASE_ANON_KEY') ||
    readEnvClean('SUPABASE_SERVICE_ROLE_KEY');
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';

  if (!url || !apiKey || !authHeader) return null;

  return createClient(url, apiKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  });
}

export function isValidUuid(value) {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())
  );
}

export function sanitizeText(value, maxLength = 160) {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLength);
}

export function isSafeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function readJsonBody(req) {
  if (req.body === undefined || req.body === null || req.body === '') return {};
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return null;
}

export async function requireUser(req, res) {
  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'NOT_AUTHENTICATED' });
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'NOT_AUTHENTICATED' });
    return null;
  }

  const supabase = getSupabaseAdmin();
  let { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) {
    const userClient = getUserSupabaseClient(req);
    if (userClient) {
      const fallback = await userClient.auth.getUser();
      if (!fallback.error && fallback.data?.user) {
        data = fallback.data;
        error = null;
      }
    }
  }

  if (error || !data?.user) {
    let tokenIss = '';
    const parts = token.split('.');
    if (parts.length === 3) {
      try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        tokenIss = payload.iss || '';
      } catch {
        tokenIss = '';
      }
    }

    const configuredUrl = getSupabaseUrl();
    const projectMismatch =
      tokenIss && configuredUrl && !tokenIss.startsWith(configuredUrl);

    console.error('[requireUser] getUser falló:', {
      status: error?.status ?? null,
      code: error?.code ?? null,
      message: error?.message ?? 'sin_user',
      configuredUrl,
      tokenIss,
      serviceKeyInfo: describeJwtKey(readEnvClean('SUPABASE_SERVICE_ROLE_KEY')),
    });

    res.status(401).json({
      ok: false,
      error: 'INVALID_SESSION',
      message: projectMismatch
        ? 'Las variables SUPABASE_URL y VITE_SUPABASE_URL de Vercel apuntan a proyectos distintos.'
        : 'Tu sesión no se pudo validar en el servidor. Cierra sesión y vuelve a entrar.',
    });
    return null;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, display_name, role')
    .eq('id', data.user.id)
    .maybeSingle();

  return {
    supabase,
    userSupabase: getUserSupabaseClient(req),
    user: data.user,
    profile: profile || { id: data.user.id, display_name: '', role: 'user' },
  };
}

export async function requireAdmin(req, res) {
  const auth = await requireUser(req, res);
  if (!auth) return null;

  if (auth.profile.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'ADMIN_REQUIRED' });
    return null;
  }

  return auth;
}

export async function getRoomMembership(supabase, roomId, userId) {
  if (!isValidUuid(roomId)) return null;

  const { data: member } = await supabase
    .from('room_members')
    .select('member_role')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .maybeSingle();

  if (!member) return null;

  const { data: room } = await supabase
    .from('rooms')
    .select('id, is_pro, max_members')
    .eq('id', roomId)
    .maybeSingle();

  if (!room) return null;
  return { ...room, member_role: member.member_role };
}