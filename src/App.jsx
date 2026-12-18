import { useEffect, useMemo, useState } from 'react';
import CabinScene from './components/CabinScene.jsx';
import SlimeMascot from './components/SlimeMascot.jsx';
import ThemeDock from './components/ThemeDock.jsx';
import { applyTheme, getInitialPreferences, getPaletteById } from './lib/palettes.js';

const FREE_CATEGORIES = ['Películas', 'Series', 'Planes'];
const PRO_CATEGORIES = [
  'Videojuegos',
  'Juegos de mesa',
  'Viajes',
  'Comida',
  'Libros',
  'Música',
  'Retos',
  'Wishlist',
];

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

export default function App() {
  const initial = useMemo(() => getInitialPreferences(), []);
  const [paletteId, setPaletteId] = useState(initial.palette);
  const [themeMode, setThemeMode] = useState(initial.theme);
  const [mood, setMood] = useState('happy');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [manifestState, setManifestState] = useState({ status: 'idle', text: 'Sin comprobar' });

  const activePalette = useMemo(() => getPaletteById(paletteId), [paletteId]);
  const currentPhrase = SLIME_PHRASES[themeMode][phraseIdx % SLIME_PHRASES[themeMode].length];

  useEffect(() => {
    applyTheme(paletteId, themeMode);
  }, [paletteId, themeMode]);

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
            <span className="brand-badge">Fase 4</span>
          </div>

          <button type="button" className="icon-pill-btn" onClick={handleToggleMode}>
            {themeMode === 'night' ? 'Pasar a día' : 'Pasar a noche'}
          </button>
        </header>

        <section className="liquid-card hero-card">
          <div>
            <div className="hero-eyebrow">
              {themeMode === 'night' ? 'Noche en la cabaña' : 'Día en la cabaña'} · {activePalette.name}
            </div>
            <h2 className="hero-heading">Tu refugio para decidir sin dar vueltas</h2>
            <p className="hero-copy">
              Ya tienes activa la estética Liquid Mood, el fondo animado Día/Noche con la fogata y
              el Slime sincronizado con las doce paletas. En la Fase 5 conectaremos el inicio de
              sesión y las salas sobre esta misma pantalla.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn-primary" onClick={handleSlimeTap}>
                Cambiar ánimo del Slime
              </button>
              <button type="button" className="btn-secondary" onClick={handleToggleMode}>
                {themeMode === 'night' ? 'Ver de día' : 'Encender fogata'}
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
          <ThemeDock
            activePaletteId={paletteId}
            themeMode={themeMode}
            onSelectPalette={handleSelectPalette}
            onSelectMode={handleSelectMode}
          />

          <section className="liquid-card panel-card">
            <div>
              <h2 className="panel-title">Mapa de categorías listo</h2>
              <p className="panel-subtitle">
                Misma separación que ya protegen Supabase y tu ruta /api/ai entre Modo Base y Modo
                Completo.
              </p>
            </div>

            <div>
              <div className="category-group-label">Modo Base (gratis)</div>
              <div className="chips-wrap">
                {FREE_CATEGORIES.map((cat) => (
                  <span key={cat} className="chip is-free">
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="category-group-label">Modo Completo (Pro)</div>
              <div className="chips-wrap">
                {PRO_CATEGORIES.map((cat) => (
                  <span key={cat} className="chip is-pro">
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>

        <section className="liquid-card panel-card">
          <div className="status-row">
            <div>
              <h2 className="panel-title">Prueba rápida del manifiesto dinámico</h2>
              <p className="panel-subtitle">
                Comprueba desde aquí dentro que /api/manifest responde con el color activo.
              </p>
            </div>

            <div className="hero-actions">
              <span className={`status-pill ${manifestState.status === 'ok' ? 'is-ok' : ''}`}>
                {manifestState.text}
              </span>
              <button type="button" className="btn-secondary" onClick={handleCheckManifest}>
                Comprobar /api/manifest
              </button>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}