import { useEffect, useMemo, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import CabinScene from './components/CabinScene.jsx';
import SearchProbe from './components/SearchProbe.jsx';
import SlimeMascot from './components/SlimeMascot.jsx';
import ThemeDock from './components/ThemeDock.jsx';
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

  const activePalette = useMemo(() => getPaletteById(paletteId), [paletteId]);
  const currentPhrase = SLIME_PHRASES[themeMode][phraseIdx % SLIME_PHRASES[themeMode].length];
  const displayName =
    session?.user?.user_metadata?.display_name || session?.user?.email || 'Cuenta activa';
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
        setMood('happy');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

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
            <span className="brand-badge">{session && !isRecovery ? 'Sesión activa' : 'Fase 5'}</span>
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
{`VITE_SUPABASE_URL=https://jajucgibxtffjdysbylh.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_HEI7WFgLTCUoenBvpCOZ_A_i75TiIBy`}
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
                Inicia sesión para conectar con Supabase y desbloquear las llamadas privadas a tu
                servidor <code>/api/*</code>.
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
                  Tu navegador ya mantiene la sesión con Supabase y adjunta el token{' '}
                  <code>Bearer</code> automáticamente en cada llamada a tu servidor.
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
                  <h2 className="panel-title">Estado de la conexión</h2>
                  <p className="panel-subtitle">
                    Comprobación rápida de tu sesión actual y de lo que queda por enlazar en la
                    Fase 5 · Parte 2.
                  </p>
                </div>

                <div className="session-meta">
                  <div className="meta-item">
                    <span className="meta-label">Correo</span>
                    <span className="meta-value">{session.user.email}</span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-label">ID de usuario</span>
                    <span className="meta-value">{shortUserId}</span>
                  </div>
                </div>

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