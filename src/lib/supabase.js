import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function translateAuthError(error) {
  const raw = String(error?.message || '');
  const lower = raw.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Aún no has confirmado tu correo. Revisa tu bandeja de entrada o spam.';
  }
  if (lower.includes('user already registered')) {
    return 'Ya existe una cuenta registrada con ese correo.';
  }
  if (lower.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (lower.includes('unable to validate email')) {
    return 'El formato del correo no es válido.';
  }
  if (lower.includes('signup is disabled')) {
    return 'El registro de cuentas nuevas está desactivado en este momento.';
  }
  if (error?.status === 429 || lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Demasiados intentos seguidos. Espera un momento antes de volver a probar.';
  }
  if (lower.includes('same_password') || lower.includes('different from the old password')) {
    return 'La nueva contraseña debe ser distinta de la anterior.';
  }

  return raw || 'No se pudo completar la operación. Inténtalo de nuevo.';
}