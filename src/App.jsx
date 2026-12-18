import { useEffect, useMemo, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import CabinScene from './components/CabinScene.jsx';
import SearchProbe from './components/SearchProbe.jsx';
import SlimeMascot from './components/SlimeMascot.jsx';
import ThemeDock from './components/ThemeDock.jsx';
import { apiFetch } from './lib/api.js';
import { applyTheme, getInitialPreferences, getPaletteById } from './lib/palettes.js';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';

const SLIME_PHRASES = {
  night: [
    'La fogata ya está encendida.',
    'Buena hora para elegir algo tranquilo.',
    'Todo listo en la cabaña.',
    '¿Nos damos un respiro antes de decidir?',
  ],
  day: [
    'Hace buen día para organizar un plan.',
    'Aquí tienes todo a mano, sin prisas.',
    'Un color nuevo siempre sienta bien.',
    '¿Qué nos apetece apuntar hoy?',
  ],
};

const MOOD_CYCLE = ['happy', 'excited', 'calm', 'sleepy'];

const NEXT_STEPS = [
  'Crear y unirse a salas con código',
  'Guardar y listar fichas de room_items',
  'Probar /api/ai desde la interfaz',
];

function normalizeUsername(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export default function App() {
  const initial = useMemo(() => getInitialPreferences(), []);
  const [paletteId, setPaletteId] = useState(initial.palette);
  const [themeMode, setThemeMode] = useState(initial.theme);
  const [mood, setMood] = useState('happy');
  const [phraseIdx, setPhraseIdx] = useState(0);

  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [isRecovery, setIsRecovery] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [manifestState, setManifestState] = useState({ status: 'idle', text: 'Sin comprobar' });

  const [resolvedUsername, setResolvedUsername] = useState('');
  const [claimInput, setClaimInput] = useState('');
  const [claimCheck, setClaimCheck] = useState({ state: 'idle', text: '' });
  const [claimSaving, setClaimSaving] = useState(false);
  const [claimFeedback, setClaimFeedback] = useState(null);

  const activePalette = useMemo(() => getPaletteById(paletteId), [paletteId]);
  const currentPhrase = SLIME_PHRASES[themeMode][phraseIdx % SLIME_PHRASES[themeMode].length];
  const activeUsername = resolvedUsername || session?.user?.user_metadata?.username || '';
  const displayName = activeUsername
    ? `@${activeUsername}`
    : session?.user?.user_metadata?.display_name || session?.user?.email || 'Cuenta activa';
  const shortUserId = session?.user?.id
    ? `${session.user.id.slice(0, 8)}…${session.user.id.slice(-4)}`
    : '—';

  useEffect(() => {
    applyTheme(paletteId, themeMode);
  }, [paletteId, themeMode]);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data?.session || null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      setAuthReady(true);

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
        setMood('calm');
      } else if (event === 'SIGNED_IN') {
        setMood('excited');
      } else if (event === 'SIGNED_OUT') {
        setIsRecovery(false);
        setResolvedUsername('');
        setClaimInput('');
        setClaimCheck({ state: 'idle', text: '' });
        setClaimFeedback(null);
        setMood('happy');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || isRecovery) return undefined;

    const clean = normalizeUsername(claimInput);
    if (!clean) {
      setClaimCheck({ state: 'idle', text: '' });
      return undefined;
    }
    if (clean.length < 3) {
      setClaimCheck({ state: 'invalid', text: 'Mínimo 3 caracteres.' });
      return undefined;
    }
    if (!/^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/.test(clean) || /[._]{2}/.test(clean)) {
      setClaimCheck({
        state: 'invalid',
        text: 'Solo letras, números, punto o guion bajo sin repetir seguidos.',
      });
      return undefined;
    }

    let cancelled = false;
    setClaimCheck({ state: 'checking', text: 'Comprobando…' });

    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(
          `/api/auth?action=check&username=${encodeURIComponent(clean)}`,
          { auth: false }
        );
        if (cancelled) return;
        setClaimCheck({
          state: res.available ? 'available' : 'taken',
          text: res.message || (res.available ? `@${res.username} está libre.` : 'Ya está ocupado.'),
        });
      } catch {
        if (cancelled) return;
        setClaimCheck({ state: 'idle', text: '' });
      }
    }, 420);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [claimInput, session, isRecovery]);

  function handleSelectPalette(nextId) {
    setPaletteId(nextId);
    setMood('happy');
    setPhraseIdx((prev) => prev + 1);
  }

  function handleSelectMode(nextMode) {
    setThemeMode(nextMode);
    setMood(nextMode === 'night' ? 'sleepy' : 'calm');
    setPhraseIdx(0);
  }

  function handleToggleMode() {
    handleSelectMode(themeMode === 'night' ? 'day' : 'night');
  }

  function handleSlimeTap() {
    setPhraseIdx((prev) => prev + 1);
    setMood((prev) => {
      const next = (MOOD_CYCLE.indexOf(prev) + 1) % MOOD_CYCLE.length;
      return MOOD_CYCLE[next];
    });
  }

  async function handleClaimUsername(event) {
    event.preventDefault();
    const clean = normalizeUsername(claimInput);
    if (!clean) return;

    setClaimSaving(true);
    setClaimFeedback(null);

    try {
      const res = await apiFetch('/api/auth', {
        method: 'POST',
        body: { action: 'claim_username', username: clean },
      });

      setResolvedUsername(res.username);
      setClaimInput('');
      setClaimCheck({ state: 'idle', text: '' });
      setClaimFeedback({
        type: 'ok',
        text: res.message || `Tu usuario ahora es @${res.username}.`,
      });
      setMood('excited');

      if (supabase) {
        await supabase.auth.refreshSession().catch(() => {});
      }
    } catch (error) {
      setClaimFeedback({
        type: 'error',
        text: error.message || 'No se pudo guardar el usuario.',
      });
      setMood('sleepy');
    } finally {
      setClaimSaving(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        await supabase.auth.signOut({ scope: 'local' });
        setSession(null);
      }
    } finally {
      setSigningOut(false);
    }
  }

  async function handleCheckManifest() {
    setManifestState({ status: 'loading', text: 'Comprobando…' });
    try {
      const res = await fetch(`/api/manifest?color=${encodeURIComponent(paletteId)}`);
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      const data = await res.json();
      setManifestState({
        status: 'ok',
        text: `${data.name} · ${data.theme_color}`,
      });
      setMood('excited');
    } catch {
      setManifestState({
        status: 'local',
        text: 'En local no corre /api; pruébalo en Vercel',
      });
    }
  }

  return (
    <>
      <CabinScene />

      <main className="app-shell">
        <header className="liquid-card topbar">
          <div className="brand-group">
            <span className="brand-dot" />
            <h1 className="brand-title">Mariva Mood</h1>
            <span className="brand-badge">
              {session && !isRecovery ? 'Sesión activa' : 'Fase 5'}
            </span>
          </div>

          <div className="topbar-actions">
            <button type="button" className="icon-pill-btn" onClick={handleToggleMode}>
              {themeMode === 'night' ? 'Pasar a día' : 'Pasar a noche'}
            </button>
            {session && !isRecovery && (
              <button
                type="button"
                className="icon-pill-btn"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                {signingOut ? 'Saliendo…' : 'Cerrar sesión'}
              </button>
            )}
          </div>
        </header>

        {!isSupabaseConfigured ? (
          <section className="liquid-card hero-card">
            <div>
              <div className="hero-eyebrow">Faltan variables de Supabase</div>
              <h2 className="hero-heading">Conecta tu proyecto para abrir la puerta</h2>
              <p className="hero-copy">
                Añade estas dos variables en <code>.env.local</code> (para tu ordenador) y en{' '}
                <strong>Vercel → Project Settings → Environment Variables</strong> usando la clave
                pública <code>anon</code> / <code>publishable</code> (nunca <code>service_role</code>):
              </p>
              <pre className="setup-code">
{`VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=tu_clave_publica`}
              </pre>
            </div>

            <SlimeMascot
              palette={activePalette}
              mood="sleepy"
              message="Cuando pongas las claves, entro contigo."
              size={188}
              onInteract={handleSlimeTap}
            />
          </section>
        ) : !authReady ? (
          <section className="liquid-card hero-card">
            <div>
              <div className="hero-eyebrow">Comprobando acceso</div>
              <h2 className="hero-heading">Preparando la cabaña…</h2>
              <p className="hero-copy">Estamos recuperando tu sesión guardada en este dispositivo.</p>
            </div>
            <SlimeMascot
              palette={activePalette}
              mood="calm"
              message="Un segundito."
              size={176}
              onInteract={handleSlimeTap}
            />
          </section>
        ) : !session || isRecovery ? (
          <section className="auth-layout">
            <div className="liquid-card hero-intro-card">
              <div className="hero-eyebrow">
                {themeMode === 'night' ? 'Noche en la cabaña' : 'Día en la cabaña'} ·{' '}
                {activePalette.name}
              </div>
              <h2 className="hero-heading">Tu refugio para decidir sin dar vueltas</h2>
              <p className="hero-copy">
                Entra con tu <strong>@usuario</strong> (o correo) para acceder a tus salas y
                búsquedas conectadas con tu servidor <code>/api/*</code>.
              </p>
              <SlimeMascot
                palette={activePalette}
                mood={mood}
                message={currentPhrase}
                size={184}
                onInteract={handleSlimeTap}
              />
            </div>

            <AuthPanel
              isRecovery={isRecovery}
              onPasswordUpdated={() => setIsRecovery(false)}
              onMoodChange={setMood}
              onUsernameResolved={setResolvedUsername}
            />
          </section>
        ) : (
          <>
            <section className="liquid-card hero-card">
              <div>
                <div className="hero-eyebrow">
                  Sesión verificada · {activePalette.name}
                </div>
                <h2 className="hero-heading">Hola, {displayName}</h2>
                <p className="hero-copy">
                  Tu sesión ya se comunica con Supabase y <code>/api/*</code> sin errores.
                  {activeUsername
                    ? ` A partir de ahora puedes entrar siempre usando @${activeUsername}.`
                    : ' Elige tu @usuario abajo para no tener que escribir tu correo al entrar.'}
                </p>
                <div className="hero-actions">
                  <button type="button" className="btn-primary" onClick={handleSlimeTap}>
                    Cambiar ánimo del Slime
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    {signingOut ? 'Saliendo…' : 'Cerrar sesión'}
                  </button>
                </div>
              </div>

              <SlimeMascot
                palette={activePalette}
                mood={mood}
                message={currentPhrase}
                size={196}
                onInteract={handleSlimeTap}
              />
            </section>

            <div className="bento-grid">
              <SearchProbe onMoodChange={setMood} />

              <section className="liquid-card panel-card">
                <div>
                  <h2 className="panel-title">Tu cuenta y @usuario</h2>
                  <p className="panel-subtitle">
                    Comprueba tu usuario legible para entrar sin recordar el correo cada vez.
                  </p>
                </div>

                <div className="session-meta">
                  <div className="meta-item">
                    <span className="meta-label">Usuario</span>
                    <span className="meta-value">
                      {activeUsername ? `@${activeUsername}` : 'Sin asignar todavía'}
                    </span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-label">Correo</span>
                    <span className="meta-value">{session.user.email}</span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-label">ID de usuario</span>
                    <span className="meta-value">{shortUserId}</span>
                  </div>
                </div>

                <form className="auth-form" onSubmit={handleClaimUsername} noValidate>
                  <div className="field-group">
                    <label className="field-label" htmlFor="claim-username">
                      {activeUsername ? 'Cambiar @usuario' : 'Asignar tu @usuario'}
                    </label>
                    <div className="search-bar">
                      <input
                        id="claim-username"
                        type="text"
                        className="field-input"
                        placeholder="Ej. lunvaxx"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        maxLength={21}
                        value={claimInput}
                        onChange={(e) => setClaimInput(e.target.value)}
                        disabled={claimSaving}
                      />
                      <button
                        type="submit"
                        className="btn-primary"
                        disabled={
                          claimSaving ||
                          !claimInput.trim() ||
                          claimCheck.state === 'taken' ||
                          claimCheck.state === 'invalid' ||
                          claimCheck.state === 'checking'
                        }
                      >
                        {claimSaving ? 'Guardando…' : 'Guardar'}
                      </button>
                    </div>
                    {claimCheck.text && (
                      <span className={`username-status is-${claimCheck.state}`}>
                        {claimCheck.text}
                      </span>
                    )}
                  </div>

                  {claimFeedback && (
                    <div className={`form-alert is-${claimFeedback.type}`} role="status">
                      {claimFeedback.text}
                    </div>
                  )}
                </form>

                <div>
                  <div className="category-group-label">Siguiente bloque (Parte 2)</div>
                  <div className="pending-list">
                    {NEXT_STEPS.map((step) => (
                      <span key={step} className="chip">
                        {step}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="status-row">
                  <span className={`status-pill ${manifestState.status === 'ok' ? 'is-ok' : ''}`}>
                    {manifestState.text}
                  </span>
                  <button type="button" className="btn-secondary" onClick={handleCheckManifest}>
                    Probar /api/manifest
                  </button>
                </div>
              </section>
            </div>
          </>
        )}

        <ThemeDock
          activePaletteId={paletteId}
          themeMode={themeMode}
          onSelectPalette={handleSelectPalette}
          onSelectMode={handleSelectMode}
        />
      </main>
    </>
  );
}