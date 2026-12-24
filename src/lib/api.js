import { supabase } from './supabase.js';

export class ApiError extends Error {
  constructor(message, { code = 'REQUEST_FAILED', status = 0, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.data = data;
  }
}

function extractApiError(payload, status) {
  if (!payload || typeof payload !== 'object') {
    return {
      code: `HTTP_${status}`,
      message: `La petición falló (HTTP ${status}).`,
    };
  }

  const rawError = payload.error;
  const nestedError = rawError && typeof rawError === 'object' ? rawError : null;

  const code =
    (typeof rawError === 'string' && rawError) ||
    (typeof nestedError?.code === 'string' && nestedError.code) ||
    (typeof payload.code === 'string' && payload.code) ||
    `HTTP_${status}`;

  const message =
    (typeof payload.message === 'string' && payload.message.trim()) ||
    (typeof nestedError?.message === 'string' && nestedError.message.trim()) ||
    (typeof rawError === 'string' && rawError.trim()) ||
    `La petición falló (HTTP ${status}).`;

  return { code, message };
}

async function getValidAccessToken(forceRefresh = false) {
  if (!supabase) {
    throw new ApiError('Supabase no está configurado en este entorno.', {
      code: 'SUPABASE_NOT_CONFIGURED',
    });
  }

  if (forceRefresh) {
    const { data, error } = await supabase.auth.refreshSession();
    if (!error && data?.session?.access_token) {
      return data.session.access_token;
    }
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    throw new ApiError('Tu sesión ha caducado. Vuelve a iniciar sesión.', {
      code: 'NOT_AUTHENTICATED',
      status: 401,
    });
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const currentSession = sessionData?.session;

  if (sessionError || !currentSession?.access_token) {
    const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
    if (!refreshErr && refreshed?.session?.access_token) {
      return refreshed.session.access_token;
    }
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    throw new ApiError('Tu sesión no está activa. Vuelve a iniciar sesión.', {
      code: 'NOT_AUTHENTICATED',
      status: 401,
    });
  }

  const expiresAtMs = (currentSession.expires_at || 0) * 1000;
  if (expiresAtMs && expiresAtMs - Date.now() < 60_000) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed?.session?.access_token) {
      return refreshed.session.access_token;
    }
  }

  return currentSession.access_token;
}

export async function apiFetch(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    auth = true,
    headers: customHeaders = {},
    signal,
  } = options;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (auth) {
    const token = await getValidAccessToken(false);
    headers.Authorization = `Bearer ${token}`;
  }

  const fetchOptions = {
    method,
    headers,
    signal,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  let response = await fetch(path, fetchOptions);

  if (response.status === 401 && auth) {
    const freshToken = await getValidAccessToken(true);
    fetchOptions.headers = {
      ...headers,
      Authorization: `Bearer ${freshToken}`,
    };
    response = await fetch(path, fetchOptions);
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok || (isJson && payload && payload.ok === false)) {
    const { code, message } = extractApiError(isJson ? payload : null, response.status);

    throw new ApiError(message, {
      code,
      status: response.status,
      data: payload,
    });
  }

  if (!isJson) {
    throw new ApiError(
      'Esta ruta no devolvió JSON. Si estás en localhost con "npm run dev", las funciones /api/* solo responden en Vercel.',
      {
        code: 'NON_JSON_RESPONSE',
        status: response.status,
        data: payload,
      }
    );
  }

  return payload;
}