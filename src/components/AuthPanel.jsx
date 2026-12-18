import { useEffect, useState } from 'react';
import { supabase, translateAuthError } from '../lib/supabase.js';

export default function AuthPanel({ isRecovery = false, onPasswordUpdated, onMoodChange }) {
  const [mode, setMode] = useState(isRecovery ? 'reset' : 'login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'error'|'ok'|'info', text: string }

  useEffect(() => {
    if (isRecovery) {
      setMode('reset');
      setFeedback({
        type: 'info',
        text: 'Escribe tu nueva contraseña para completar la recuperación.',
      });
    }
  }, [isRecovery]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setFeedback(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!supabase) return;

    setFeedback(null);
    const cleanEmail = email.trim();

    if (mode !== 'reset') {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setFeedback({ type: 'error', text: 'Introduce un correo electrónico válido.' });
        return;
      }
    }

    if ((mode === 'login' || mode === 'signup' || mode === 'reset') && password.length < 6) {
      setFeedback({ type: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    if (mode === 'reset' && password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Las dos contraseñas no coinciden.' });
      return;
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        if (onMoodChange) onMoodChange('excited');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: displayName.trim() ? { display_name: displayName.trim() } : undefined,
          },
        });
        if (error) throw error;

        if (!data?.session) {
          setFeedback({
            type: 'ok',
            text: 'Listo: revisa tu correo (y la carpeta de spam) para confirmar tu cuenta antes de entrar.',
          });
          setPassword('');
          if (onMoodChange) onMoodChange('happy');
        } else if (onMoodChange) {
          onMoodChange('excited');
        }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;

        setFeedback({
          type: 'ok',
          text: 'Si ese correo está registrado, te llegará en unos minutos un enlace para cambiar la contraseña.',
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
      setFeedback({ type: 'error', text: translateAuthError(error) });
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
          {mode === 'signup' && 'Crea tu cuenta en Mariva Mood'}
          {mode === 'forgot' && 'Recupera tu contraseña'}
          {mode === 'reset' && 'Elige una contraseña nueva'}
        </h2>
        <p className="panel-subtitle">
          {mode === 'login' && 'Usa el correo y la contraseña que diste de alta en Supabase.'}
          {mode === 'signup' && 'Solo necesitas un correo y una contraseña de 6 o más caracteres.'}
          {mode === 'forgot' && 'Te enviaremos un enlace para volver a entrar sin perder nada.'}
          {mode === 'reset' && 'Al guardarla entrarás directamente en tu sesión.'}
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {mode === 'signup' && (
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
        )}

        {mode !== 'reset' && (
          <div className="field-group">
            <label className="field-label" htmlFor="auth-email">
              Correo electrónico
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
                placeholder="Mínimo 6 caracteres"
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

        <button type="submit" className="btn-primary auth-submit" disabled={loading}>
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