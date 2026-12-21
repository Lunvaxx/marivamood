import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const ICON_PREF_KEY = 'marivamood_custom_app_icon_v4';

const SLIME_COLORS = [
  { id: 'mint', label: 'Menta', dot: '#34d399' },
  { id: 'sage', label: 'Matcha', dot: '#86efac' },
  { id: 'aqua', label: 'Turquesa', dot: '#2dd4bf' },
  { id: 'sky', label: 'Cielo', dot: '#38bdf8' },
  { id: 'indigo', label: 'Índigo', dot: '#818cf8' },
  { id: 'lavender', label: 'Lavanda', dot: '#c084fc' },
  { id: 'berry', label: 'Frambuesa', dot: '#f472b6' },
  { id: 'cherry', label: 'Cereza', dot: '#fb7185' },
  { id: 'coral', label: 'Coral', dot: '#fda4af' },
  { id: 'peach', label: 'Melocotón', dot: '#fb923c' },
  { id: 'honey', label: 'Miel', dot: '#facc15' },
  { id: 'pearl', label: 'Perla', dot: '#e2e8f0' },
];

const BODY_STYLES = [
  { id: 'glossy', label: 'Gelatina' },
  { id: 'split_crimson', label: 'Mitad Negro/Rojo' },
  { id: 'split_pastel', label: 'Mitad Menta/Lila' },
  { id: 'galaxy', label: 'Galaxia Holo' },
];

const BG_THEMES = [
  { id: 'forest', label: 'Bosque', dot: '#163026' },
  { id: 'cosmic', label: 'Cósmico', dot: '#271745' },
  { id: 'midnight', label: 'Medianoche', dot: '#132442' },
  { id: 'sunset', label: 'Atardecer', dot: '#451a2b' },
  { id: 'aurora', label: 'Aurora', dot: '#13383a' },
  { id: 'obsidian', label: 'Obsidiana', dot: '#18181e' },
  { id: 'cream', label: 'Crema Cozy', dot: '#f7efe3' },
];

const BG_EFFECTS = [
  { id: 'stars', label: 'Estrellitas' },
  { id: 'neon_ring', label: 'Aro Neón' },
  { id: 'hearts', label: 'Corazones' },
  { id: 'sparkles', label: 'Destellos' },
  { id: 'none', label: 'Limpio' },
];

const ACCESSORIES = [
  { id: 'sprout', label: 'Brote tierno' },
  { id: 'headphones', label: 'Cascos gamer' },
  { id: 'cat_ears', label: 'Orejitas gato' },
  { id: 'crown', label: 'Corona' },
  { id: 'bow', label: 'Lacito' },
  { id: 'cool_glasses', label: 'Gafas cool' },
  { id: 'wizard_hat', label: 'Gorro mago' },
  { id: 'none', label: 'Sin accesorio' },
];

const EXPRESSIONS = [
  { id: 'happy', label: 'Feliz' },
  { id: 'excited', label: 'Radiante' },
  { id: 'wink', label: 'Guiño' },
  { id: 'love', label: 'Enamorado' },
  { id: 'cat', label: 'Gatito' },
  { id: 'sleepy', label: 'Dormilón' },
];

const PRESETS = [
  {
    id: 'cozy',
    label: 'Cabaña Cozy',
    config: {
      slimeColor: 'mint',
      bodyStyle: 'glossy',
      bgTheme: 'forest',
      bgEffect: 'stars',
      accessory: 'sprout',
      expression: 'happy',
    },
  },
  {
    id: 'gamer',
    label: 'Gamer Neón',
    config: {
      slimeColor: 'lavender',
      bodyStyle: 'galaxy',
      bgTheme: 'midnight',
      bgEffect: 'neon_ring',
      accessory: 'headphones',
      expression: 'wink',
    },
  },
  {
    id: 'dual',
    label: 'Dual Rebel',
    config: {
      slimeColor: 'cherry',
      bodyStyle: 'split_crimson',
      bgTheme: 'obsidian',
      bgEffect: 'sparkles',
      accessory: 'cat_ears',
      expression: 'cat',
    },
  },
  {
    id: 'kawaii',
    label: 'Kawaii Love',
    config: {
      slimeColor: 'berry',
      bodyStyle: 'split_pastel',
      bgTheme: 'cosmic',
      bgEffect: 'hearts',
      accessory: 'bow',
      expression: 'love',
    },
  },
];

const DEFAULT_CONFIG = PRESETS[0].config;

function readSavedIconConfig() {
  try {
    const raw = localStorage.getItem(ICON_PREF_KEY);
    return raw ? { ...DEFAULT_CONFIG, ...JSON.parse(raw) } : DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function buildIconQuery(config) {
  return new URLSearchParams({
    color: config.slimeColor,
    style: config.bodyStyle,
    bg: config.bgTheme,
    effect: config.bgEffect,
    acc: config.accessory,
    exp: config.expression,
    v: '2',
  }).toString();
}

export function applyCustomAppIcon(config = readSavedIconConfig()) {
  if (typeof document === 'undefined') return '';
  const query = buildIconQuery(config);
  const bg = BG_THEMES.find((b) => b.id === config.bgTheme) || BG_THEMES[0];
  const icon192 = `/api/icon?size=192&${query}`;
  const icon512 = `/api/icon?size=512&${query}`;

  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) iconLink.setAttribute('href', icon192);

  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIcon) appleIcon.setAttribute('href', icon512);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', bg.dot);

  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink) {
    manifestLink.setAttribute('href', `/api/manifest?${query}`);
  }

  return icon512;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)].id;
}

export default function InstallAppModal({
  open,
  onClose,
  deferredPrompt,
  onTriggerInstall,
}) {
  const [config, setConfig] = useState(() => readSavedIconConfig());
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    applyCustomAppIcon(config);
  }, [open, config]);

  if (!open) return null;

  const query = buildIconQuery(config);
  const previewSrc = `/api/icon?size=256&${query}`;
  const downloadSrc = `/api/icon?size=512&${query}`;

  function applyAndSave(nextConfig, noticeText) {
    setConfig(nextConfig);
    try {
      localStorage.setItem(ICON_PREF_KEY, JSON.stringify(nextConfig));
    } catch {
      // Ignorar
    }
    applyCustomAppIcon(nextConfig);
    setSavedNotice(noticeText);
  }

  function updateField(field, value) {
    applyAndSave(
      { ...config, [field]: value },
      'Icono guardado y listo para instalar.'
    );
  }

  function handleRandomize() {
    applyAndSave(
      {
        slimeColor: pickRandom(SLIME_COLORS),
        bodyStyle: pickRandom(BODY_STYLES),
        bgTheme: pickRandom(BG_THEMES),
        bgEffect: pickRandom(BG_EFFECTS),
        accessory: pickRandom(ACCESSORIES),
        expression: pickRandom(EXPRESSIONS),
      },
      'Combinación aleatoria aplicada.'
    );
  }

  function handleDownloadPng() {
    const a = document.createElement('a');
    a.href = downloadSrc;
    a.download = 'mariva-mood-icono.png';
    a.click();
  }

  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Personalizar icono e instalar Mariva Mood"
      onClick={onClose}
    >
      <div
        className="liquid-card modal-card icon-studio-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div className="modal-header-info">
            <div className="hero-eyebrow">Estudio de icono PWA</div>
            <h3 className="panel-title">Diseña tu icono e instala la app</h3>
          </div>
          <button
            type="button"
            className="mini-btn modal-close-btn"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <div className="filter-pills">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="chip chip-btn"
              onClick={() =>
                applyAndSave(preset.config, `Estilo «${preset.label}» aplicado.`)
              }
            >
              ✦ {preset.label}
            </button>
          ))}
          <button
            type="button"
            className="chip chip-btn"
            onClick={handleRandomize}
          >
            Aleatorio
          </button>
        </div>

        <div className="icon-customizer-box">
          <div className="icon-preview-column">
            <img
              src={previewSrc}
              alt="Vista previa del icono de Mariva Mood"
              className="app-icon-preview-img"
            />
            <span className="app-icon-preview-label">Mariva Mood</span>
            <button
              type="button"
              className="mini-btn"
              onClick={handleDownloadPng}
            >
              Descargar PNG
            </button>
          </div>

          <div className="icon-controls-column">
            <div className="field-group">
              <span className="field-label">Acabado del Slime</span>
              <div className="filter-pills">
                {BODY_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`chip chip-btn ${config.bodyStyle === st.id ? 'is-active' : ''}`}
                    onClick={() => updateField('bodyStyle', st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {config.bodyStyle === 'glossy' && (
              <div className="field-group">
                <span className="field-label">Color del Slime</span>
                <div className="filter-pills">
                  {SLIME_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`chip chip-btn ${config.slimeColor === c.id ? 'is-active' : ''}`}
                      onClick={() => updateField('slimeColor', c.id)}
                    >
                      <span
                        className="swatch-dot"
                        style={{ backgroundColor: c.dot }}
                      />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="field-group">
              <span className="field-label">Fondo y efectos</span>
              <div className="filter-pills">
                {BG_THEMES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`chip chip-btn ${config.bgTheme === b.id ? 'is-active' : ''}`}
                    onClick={() => updateField('bgTheme', b.id)}
                  >
                    <span
                      className="swatch-dot"
                      style={{ backgroundColor: b.dot }}
                    />
                    {b.label}
                  </button>
                ))}
              </div>
              <div className="filter-pills">
                {BG_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    className={`chip chip-btn ${config.bgEffect === ef.id ? 'is-active' : ''}`}
                    onClick={() => updateField('bgEffect', ef.id)}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Accesorio</span>
              <div className="filter-pills">
                {ACCESSORIES.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    className={`chip chip-btn ${config.accessory === acc.id ? 'is-active' : ''}`}
                    onClick={() => updateField('accessory', acc.id)}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Expresión</span>
              <div className="filter-pills">
                {EXPRESSIONS.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    className={`chip chip-btn ${config.expression === exp.id ? 'is-active' : ''}`}
                    onClick={() => updateField('expression', exp.id)}
                  >
                    {exp.label}
                  </button>
                ))}
              </div>
            </div>

            {savedNotice && <div className="panel-subtitle">{savedNotice}</div>}
          </div>
        </div>

        {deferredPrompt && (
          <div className="custom-list-box">
            <div className="search-result-title">Instalación directa disponible</div>
            <p className="panel-subtitle">
              Se instalará en tu dispositivo como aplicación nativa limpia con este icono.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                await onTriggerInstall();
                onClose();
              }}
            >
              Instalar ahora con este icono
            </button>
          </div>
        )}

        <div className="install-steps-grid">
          <div className="rooms-guide-card">
            <div className="search-result-title">Android (Chrome / Edge)</div>
            <p className="panel-subtitle">
              Borra primero cualquier acceso directo viejo con el símbolo de Chrome. Luego abre
              el menú <strong>⋮</strong> y pulsa <strong>«Instalar aplicación»</strong> para que
              aparezca tu diseño limpio.
            </p>
          </div>

          <div className="rooms-guide-card">
            <div className="search-result-title">iPhone / iPad (Safari)</div>
            <p className="panel-subtitle">
              Toca el botón <strong>Compartir</strong> (cuadrado con flecha hacia arriba) y
              selecciona <strong>«Añadir a pantalla de inicio»</strong>.
            </p>
          </div>

          <div className="rooms-guide-card">
            <div className="search-result-title">Ordenador (Chrome / Edge)</div>
            <p className="panel-subtitle">
              Haz clic en el icono de instalación situado a la derecha de la barra de direcciones
              y confirma <strong>«Instalar»</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}