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

export function getSupabaseAdmin() {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.');
  }

  cachedClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return cachedClient;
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
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) {
    res.status(401).json({ ok: false, error: 'INVALID_SESSION' });
    return null;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, display_name, role')
    .eq('id', data.user.id)
    .maybeSingle();

  return {
    supabase,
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