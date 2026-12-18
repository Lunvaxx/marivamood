import { createClient } from '@supabase/supabase-js';
import {
  getSupabaseAdmin,
  getSupabaseUrl,
  readJsonBody,
  requireUser,
  sanitizeText,
} from './_lib/supabase.js';

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrador',
  'administrator',
  'root',
  'system',
  'sistema',
  'support',
  'soporte',
  'help',
  'ayuda',
  'mariva',
  'marivamood',
  'mood',
  'api',
  'auth',
  'login',
  'logout',
  'signup',
  'register',
  'profile',
  'perfil',
  'room',
  'rooms',
  'sala',
  'salas',
  'settings',
  'ajustes',
  'staff',
  'mod',
  'moderador',
  'moderator',
  'oficial',
  'official',
  'null',
  'undefined',
  'me',
  'you',
  'slime',
  'bot',
]);

const ALLOWED_ORIGINS = new Set([
  'https://marivamood.vercel.app',
  'http://localhost:5173',
]);

function getSafeOrigin(req) {
  const raw = String(req.headers.origin || '').trim().replace(/\/+$/, '');
  return ALLOWED_ORIGINS.has(raw) ? raw : 'https://marivamood.vercel.app';
}

function createAuthClient() {
  const url = getSupabaseUrl();
  const key = String(
    process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  ).trim();

  if (!url || !key) {
    throw new Error('Faltan variables de Supabase para autenticación.');
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function normalizeUsername(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

function validateUsername(raw) {
  const username = normalizeUsername(raw);

  if (username.length < 3 || username.length > 20) {
    return {
      ok: false,
      username,
      error: 'INVALID_LENGTH',
      message: 'El usuario debe tener entre 3 y 20 caracteres.',
    };
  }
  if (!/^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/.test(username)) {
    return {
      ok: false,
      username,
      error: 'INVALID_FORMAT',
      message: 'Usa solo letras, números, punto o guion bajo (empezando y terminando en letra o número).',
    };
  }
  if (/[._]{2}/.test(username)) {
    return {
      ok: false,
      username,
      error: 'INVALID_SEQUENCE',
      message: 'No pongas puntos ni guiones bajos seguidos.',
    };
  }
  if (RESERVED_USERNAMES.has(username)) {
    return {
      ok: false,
      username,
      error: 'RESERVED_USERNAME',
      message: 'Ese nombre de usuario está reservado.',
    };
  }

  return { ok: true, username };
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

async function resolveEmailByIdentifier(admin, rawIdentifier) {
  const trimmed = String(rawIdentifier || '').trim();
  const withoutAt = trimmed.replace(/^@+/, '');

  if (!withoutAt) return null;

  if (withoutAt.includes('@')) {
    const email = withoutAt.toLowerCase();
    return isValidEmail(email) ? email : null;
  }

  const check = validateUsername(withoutAt);
  if (!check.ok) return null;

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('id')
    .eq('username', check.username)
    .maybeSingle();

  if (profErr || !profile?.id) return null;

  const { data: userRes, error: userErr } = await admin.auth.admin.getUserById(profile.id);
  if (userErr || !userRes?.user?.email) return null;

  return userRes.user.email;
}

async function saveProfileUsername(admin, userId, username, displayName) {
  const { data: existing, error: selErr } = await admin
    .from('profiles')
    .select('id, display_name')
    .eq('id', userId)
    .maybeSingle();

  if (selErr) return selErr;

  if (existing) {
    const patch = { username };
    if (!existing.display_name && displayName) {
      patch.display_name = displayName;
    }
    const { error } = await admin.from('profiles').update(patch).eq('id', userId);
    return error || null;
  }

  const { error } = await admin.from('profiles').insert({
    id: userId,
    username,
    display_name: displayName || username,
  });
  return error || null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // --- Comprobar disponibilidad de @usuario ---
  if (req.method === 'GET') {
    const action = String(req.query.action || '').trim();
    if (action !== 'check') {
      return res.status(400).json({ ok: false, error: 'INVALID_ACTION' });
    }

    const check = validateUsername(req.query.username || '');
    if (!check.ok) {
      return res.status(200).json({
        ok: true,
        available: false,
        username: check.username,
        reason: check.error,
        message: check.message,
      });
    }

    try {
      const admin = getSupabaseAdmin();
      const { data: existing, error } = await admin
        .from('profiles')
        .select('id')
        .eq('username', check.username)
        .maybeSingle();

      if (error) throw error;

      return res.status(200).json({
        ok: true,
        available: !existing,
        username: check.username,
        message: existing ? 'Ese usuario ya está ocupado.' : `@${check.username} está disponible.`,
      });
    } catch (err) {
      console.error('[api/auth check] Error:', err);
      return res.status(500).json({ ok: false, error: 'CHECK_FAILED' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const body = readJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'INVALID_JSON' });
  }

  const action = String(body.action || '').trim();

  // --- Iniciar sesión con @usuario o correo ---
  if (action === 'login') {
    const identifier = sanitizeText(String(body.identifier || ''), 160);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      return res.status(400).json({
        ok: false,
        error: 'MISSING_FIELDS',
        message: 'Escribe tu usuario (o correo) y tu contraseña.',
      });
    }

    try {
      const admin = getSupabaseAdmin();
      const email = await resolveEmailByIdentifier(admin, identifier);

      if (!email) {
        return res.status(401).json({
          ok: false,
          error: 'INVALID_CREDENTIALS',
          message: 'Usuario, correo o contraseña incorrectos.',
        });
      }

      const authClient = createAuthClient();
      const { data, error } = await authClient.auth.signInWithPassword({ email, password });

      if (error || !data?.session) {
        const lower = String(error?.message || '').toLowerCase();
        if (lower.includes('email not confirmed')) {
          return res.status(403).json({
            ok: false,
            error: 'EMAIL_NOT_CONFIRMED',
            message: 'Aún no has confirmado tu correo. Revisa tu bandeja de entrada o spam.',
          });
        }
        return res.status(401).json({
          ok: false,
          error: 'INVALID_CREDENTIALS',
          message: 'Usuario, correo o contraseña incorrectos.',
        });
      }

      const { data: profile } = await admin
        .from('profiles')
        .select('username, display_name')
        .eq('id', data.user.id)
        .maybeSingle();

      return res.status(200).json({
        ok: true,
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        },
        username: profile?.username || null,
        display_name: profile?.display_name || null,
      });
    } catch (err) {
      console.error('[api/auth login] Error:', err);
      return res.status(500).json({ ok: false, error: 'LOGIN_FAILED' });
    }
  }

  // --- Registro con @usuario + correo obligatorio + contraseña ---
  if (action === 'register') {
    const check = validateUsername(body.username || '');
    const email = sanitizeText(String(body.email || ''), 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const displayName = sanitizeText(String(body.display_name || ''), 60);

    if (!check.ok) {
      return res.status(400).json({ ok: false, error: check.error, message: check.message });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({
        ok: false,
        error: 'INVALID_EMAIL',
        message: 'Introduce un correo electrónico válido para poder recuperar tu cuenta.',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({
        ok: false,
        error: 'WEAK_PASSWORD',
        message: 'La contraseña debe tener al menos 6 caracteres.',
      });
    }

    try {
      const admin = getSupabaseAdmin();
      const { data: taken, error: takenErr } = await admin
        .from('profiles')
        .select('id')
        .eq('username', check.username)
        .maybeSingle();

      if (takenErr) throw takenErr;
      if (taken) {
        return res.status(409).json({
          ok: false,
          error: 'USERNAME_TAKEN',
          message: 'Ese usuario ya está en uso. Elige otro.',
        });
      }

      const authClient = createAuthClient();
      const { data, error } = await authClient.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: getSafeOrigin(req),
          data: {
            username: check.username,
            display_name: displayName || check.username,
          },
        },
      });

      if (error) {
        const lower = String(error.message || '').toLowerCase();
        if (lower.includes('already registered')) {
          return res.status(409).json({
            ok: false,
            error: 'EMAIL_TAKEN',
            message: 'Ya existe una cuenta registrada con ese correo.',
          });
        }
        return res.status(400).json({
          ok: false,
          error: 'SIGNUP_FAILED',
          message: error.message || 'No se pudo crear la cuenta.',
        });
      }

      // Evita tocar profiles si Supabase devolvió un usuario ficticio por correo ya existente
      if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
        return res.status(200).json({
          ok: true,
          needs_confirmation: true,
          session: null,
          message: 'Si ese correo no estaba registrado, te llegará un enlace para confirmar tu cuenta.',
        });
      }

      if (data?.user?.id) {
        const profileErr = await saveProfileUsername(
          admin,
          data.user.id,
          check.username,
          displayName
        );
        if (profileErr) {
          if (profileErr.code === '23505') {
            return res.status(409).json({
              ok: false,
              error: 'USERNAME_TAKEN',
              message:
                'Tu cuenta se creó, pero alguien acaba de ocupar ese usuario. Entra con tu correo para elegir otro.',
            });
          }
          console.error('[api/auth register] Error guardando profile:', profileErr);
        }
      }

      if (!data?.session) {
        return res.status(201).json({
          ok: true,
          needs_confirmation: true,
          username: check.username,
          session: null,
          message:
            'Cuenta creada. Revisa tu correo (y spam) para confirmarla y luego entra con tu @usuario.',
        });
      }

      return res.status(201).json({
        ok: true,
        needs_confirmation: false,
        username: check.username,
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        },
      });
    } catch (err) {
      console.error('[api/auth register] Error:', err);
      return res.status(500).json({ ok: false, error: 'REGISTER_FAILED' });
    }
  }

  // --- Recuperar contraseña por @usuario o correo ---
  if (action === 'forgot') {
    const identifier = sanitizeText(String(body.identifier || ''), 160);
    if (!identifier) {
      return res.status(400).json({
        ok: false,
        error: 'MISSING_IDENTIFIER',
        message: 'Escribe tu usuario o correo electrónico.',
      });
    }

    try {
      const admin = getSupabaseAdmin();
      const email = await resolveEmailByIdentifier(admin, identifier);
      if (email) {
        const authClient = createAuthClient();
        await authClient.auth.resetPasswordForEmail(email, {
          redirectTo: getSafeOrigin(req),
        });
      }
      return res.status(200).json({
        ok: true,
        message:
          'Si esa cuenta existe, recibirás un enlace en su correo para restablecer la contraseña.',
      });
    } catch (err) {
      console.error('[api/auth forgot] Error:', err);
      return res.status(200).json({
        ok: true,
        message:
          'Si esa cuenta existe, recibirás un enlace en su correo para restablecer la contraseña.',
      });
    }
  }

  // --- Asignar o cambiar @usuario con sesión iniciada (ej. tu cuenta admin) ---
  if (action === 'claim_username') {
    const auth = await requireUser(req, res);
    if (!auth) return;

    const check = validateUsername(body.username || '');
    if (!check.ok) {
      return res.status(400).json({ ok: false, error: check.error, message: check.message });
    }

    try {
      const { data: taken, error: takenErr } = await auth.supabase
        .from('profiles')
        .select('id')
        .eq('username', check.username)
        .maybeSingle();

      if (takenErr) throw takenErr;
      if (taken && taken.id !== auth.user.id) {
        return res.status(409).json({
          ok: false,
          error: 'USERNAME_TAKEN',
          message: 'Ese usuario ya está en uso. Elige otro.',
        });
      }

      const profileErr = await saveProfileUsername(
        auth.supabase,
        auth.user.id,
        check.username,
        auth.profile.display_name || ''
      );
      if (profileErr) {
        if (profileErr.code === '23505') {
          return res.status(409).json({
            ok: false,
            error: 'USERNAME_TAKEN',
            message: 'Ese usuario ya está en uso. Elige otro.',
          });
        }
        throw profileErr;
      }

      await auth.supabase.auth.admin.updateUserById(auth.user.id, {
        user_metadata: {
          ...(auth.user.user_metadata || {}),
          username: check.username,
        },
      });

      return res.status(200).json({
        ok: true,
        username: check.username,
        message: `Tu usuario ahora es @${check.username}.`,
      });
    } catch (err) {
      console.error('[api/auth claim_username] Error:', err);
      return res.status(500).json({ ok: false, error: 'CLAIM_FAILED' });
    }
  }

  return res.status(400).json({ ok: false, error: 'INVALID_ACTION' });
}