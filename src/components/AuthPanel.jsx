import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.js';
import { supabase, translateAuthError } from '../lib/supabase.js';

function normalizeUsernameInput(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

function validateUsernameLocal(raw) {
  const username = normalizeUsernameInput(raw);
  if (!username) return { ok: false, username, message: '' };
  if (username.length < 3) {
    return { ok: false, username, message: 'Mínimo 3 caracteres.' };
  }
  if (username.length > 20) {
    return { ok: false, username, message: 'Máximo 20 caracteres.' };
  }
  if (!/^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/.test(username)) {
    return {
      ok: false,
      username,
      message: 'Solo letras, números, punto o guion bajo (empezando y terminando en letra o número).',
    };
  }
  if (/[._]{2}/.test(username)) {
    return { ok: false, username, message: 'Sin puntos ni guiones bajos seguidos.' };
  }
  return { ok: true, username, message: '' };
}

export default function AuthPanel({
  isRecovery = false,
  onPasswordUpdated,
  onMoodChange,
  onUsernameResolved,
}) {
  const [mode, setMode] = useState(isRecovery ? 'reset' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [usernameCheck, setUsernameCheck] = useState({ state: 'idle', text: '' });
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (isRecovery) {
      setMode('reset');
      setFeedback({
        type: 'info',
        text: 'Escribe tu nueva contraseña para completar la recuperación.',
      });
    }
  }, [isRecovery]);

  useEffect(() => {
    if (mode !== 'signup') return undefined;

    const local = validateUsernameLocal(username);
    if (!local.username) {
      setUsernameCheck({ state: 'idle', text: '' });
      return undefined;
    }
    if (!local.ok) {
      setUsernameCheck({ state: 'invalid', text: local.message });
      return undefined;
    }

    let cancelled = false;
    setUsernameCheck({ state: 'checking', text: 'Comprobando disponibilidad…' });

    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(
          `/api/auth?action=check&username=${encodeURIComponent(local.username)}`,
          { auth: false }
        );
        if (cancelled) return;
        setUsernameCheck({
          state: res.available ? 'available' : 'taken',
          text: res.message || (res.available ? `@${res.username} está libre.` : 'Ya está ocupado.'),
        });
      } catch {
        if (cancelled) return;
        setUsernameCheck({
          state: 'idle',
          text: 'No se pudo comprobar ahora; se validará al crear la cuenta.',
        });
      }
    }, 420);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, username]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setFeedback(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setUsernameCheck({ state: 'idle', text: '' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!supabase) return;

    setFeedback(null);

    if (mode === 'login') {
      const cleanId = identifier.trim();
      if (!cleanId) {
        setFeedback({ type: 'error', text: 'Escribe tu usuario o correo electrónico.' });
        return;
      }
      if (!password) {
        setFeedback({ type: 'error', text: 'Escribe tu contraseña.' });
        return;
      }
    } else if (mode === 'signup') {
      const local = validateUsernameLocal(username);
      if (!local.ok) {
        setFeedback({ type: 'error', text: local.message || 'Elige un @usuario válido.' });
        return;
      }
      if (usernameCheck.state === 'taken') {
        setFeedback({ type: 'error', text: 'Ese @usuario ya está ocupado. Elige otro.' });
        return;
      }
      const cleanEmail = email.trim();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setFeedback({
          type: 'error',
          text: 'Introduce un correo válido (solo lo usaremos para recuperar tu contraseña).',
        });
        return;
      }
      if (password.length < 6) {
        setFeedback({ type: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' });
        return;
      }
    } else if (mode === 'forgot') {
      if (!identifier.trim()) {
        setFeedback({ type: 'error', text: 'Escribe tu usuario o correo electrónico.' });
        return;
      }
    } else if (mode === 'reset') {
      if (password.length < 6) {
        setFeedback({ type: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' });
        return;
      }
      if (password !== confirmPassword) {
        setFeedback({ type: 'error', text: 'Las dos contraseñas no coinciden.' });
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await apiFetch('/api/auth', {
          method: 'POST',
          auth: false,
          body: {
            action: 'login',
            identifier: identifier.trim(),
            password,
          },
        });

        const { error } = await supabase.auth.setSession({
          access_token: res.session.access_token,
          refresh_token: res.session.refresh_token,
        });
        if (error) throw error;

        if (res.username && onUsernameResolved) onUsernameResolved(res.username);
        if (onMoodChange) onMoodChange('excited');
      } else if (mode === 'signup') {
        const cleanUser = normalizeUsernameInput(username);
        const res = await apiFetch('/api/auth', {
          method: 'POST',
          auth: false,
          body: {
            action: 'register',
            username: cleanUser,
            email: email.trim().toLowerCase(),
            password,
            display_name: displayName.trim() || undefined,
          },
        });

        if (res.session?.access_token && res.session?.refresh_token) {
          const { error } = await supabase.auth.setSession({
            access_token: res.session.access_token,
            refresh_token: res.session.refresh_token,
          });
          if (error) throw error;
          if (onUsernameResolved) onUsernameResolved(res.username || cleanUser);
          if (onMoodChange) onMoodChange('excited');
        } else {
          setFeedback({
            type: 'ok',
            text:
              res.message ||
              'Cuenta creada. Revisa tu correo (y spam) para confirmarla y entra con tu @usuario.',
          });
          setPassword('');
          if (onMoodChange) onMoodChange('happy');
        }
      } else if (mode === 'forgot') {
        const res = await apiFetch('/api/auth', {
          method: 'POST',
          auth: false,
          body: {
            action: 'forgot',
            identifier: identifier.trim(),
          },
        });

        setFeedback({
          type: 'ok',
          text:
            res.message ||
            'Si esa cuenta existe, te llegará un enlace a su correo para cambiar la contraseña.',
        });
        if (onMoodChange) onMoodChange('calm');
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;

        setPassword('');
        setConfirmPassword('');
        setFeedback({ type: 'ok', text: 'Contraseña actualizada correctamente.' });
        if (onMoodChange) onMoodChange('excited');
        if (onPasswordUpdated) onPasswordUpdated();
      }
    } catch (error) {
      const text = error?.code ? error.message : translateAuthError(error);
      setFeedback({ type: 'error', text });
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="liquid-card auth-card">
      {mode !== 'reset' && (
        <div className="auth-tabs" role="tablist" aria-label="Acceso a la cuenta">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`auth-tab ${mode === 'signup' ? 'is-active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            Crear cuenta
          </button>
        </div>
      )}

      <div>
        <h2 className="panel-title">
          {mode === 'login' && 'Entra en tu refugio'}
          {mode === 'signup' && 'Elige tu @usuario'}
          {mode === 'forgot' && 'Recupera tu contraseña'}
          {mode === 'reset' && 'Elige una contraseña nueva'}
        </h2>
        <p className="panel-subtitle">
          {mode === 'login' && 'Entra directamente con tu @usuario (o tu correo si lo prefieres).'}
          {mode === 'signup' &&
            'El correo solo se pide una vez para recuperar la cuenta; luego siempre entrarás con tu @usuario.'}
          {mode === 'forgot' && 'Escribe tu @usuario o correo y te enviaremos el enlace.'}
          {mode === 'reset' && 'Al guardarla entrarás directamente en tu sesión.'}
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {(mode === 'login' || mode === 'forgot') && (
          <div className="field-group">
            <label className="field-label" htmlFor="auth-identifier">
              Usuario o correo
            </label>
            <input
              id="auth-identifier"
              type="text"
              className="field-input"
              placeholder="@tu_usuario o nombre@ejemplo.com"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={loading}
            />
          </div>
        )}

        {mode === 'signup' && (
          <>
            <div className="field-group">
              <label className="field-label" htmlFor="auth-username">
                Nombre de usuario (@usuario)
              </label>
              <input
                id="auth-username"
                type="text"
                className="field-input"
                placeholder="Ej. lunvaxx"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={21}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
              />
              {usernameCheck.text && (
                <span className={`username-status is-${usernameCheck.state}`}>
                  {usernameCheck.text}
                </span>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="auth-name">
                Nombre visible (opcional)
              </label>
              <input
                id="auth-name"
                type="text"
                className="field-input"
                placeholder="Ej. Eva"
                autoComplete="nickname"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="auth-email">
                Correo electrónico (para recuperación)
              </label>
              <input
                id="auth-email"
                type="email"
                className="field-input"
                placeholder="nombre@ejemplo.com"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
          </>
        )}

        {mode !== 'forgot' && (
          <div className="field-group">
            <label className="field-label" htmlFor="auth-password">
              {mode === 'reset' ? 'Nueva contraseña' : 'Contraseña'}
            </label>
            <div className="password-wrap">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                className="field-input"
                placeholder={mode === 'login' ? 'Tu contraseña' : 'Mínimo 6 caracteres'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                tabIndex={-1}
              >
                {showPassword ? 'Ocultar' : 'Ver'}
              </button>
            </div>
          </div>
        )}

        {mode === 'reset' && (
          <div className="field-group">
            <label className="field-label" htmlFor="auth-password-confirm">
              Repite la nueva contraseña
            </label>
            <input
              id="auth-password-confirm"
              type={showPassword ? 'text' : 'password'}
              className="field-input"
              placeholder="Escríbela igual que arriba"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
            />
          </div>
        )}

        {feedback && (
          <div className={`form-alert is-${feedback.type}`} role="status">
            {feedback.text}
          </div>
        )}

        <button
          type="submit"
          className="btn-primary auth-submit"
          disabled={loading || (mode === 'signup' && usernameCheck.state === 'taken')}
        >
          {loading
            ? 'Un momento…'
            : mode === 'login'
              ? 'Entrar'
              : mode === 'signup'
                ? 'Crear cuenta'
                : mode === 'forgot'
                  ? 'Enviar enlace'
                  : 'Guardar contraseña'}
        </button>
      </form>

      {mode === 'login' && (
        <button type="button" className="text-link-btn" onClick={() => switchMode('forgot')}>
          ¿Has olvidado tu contraseña?
        </button>
      )}
      {mode === 'forgot' && (
        <button type="button" className="text-link-btn" onClick={() => switchMode('login')}>
          Volver a iniciar sesión
        </button>
      )}
    </div>
  );
}