import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

const ICON_PREF_KEY = 'marivamood_custom_app_icon_v1';

const SLIME_COLORS = [
  { id: 'mint', label: 'Menta', light: '#99f6e4', main: '#34d399', dark: '#059669' },
  { id: 'lavender', label: 'Lavanda', light: '#e9d5ff', main: '#c084fc', dark: '#7e22ce' },
  { id: 'peach', label: 'Melocotón', light: '#fed7aa', main: '#fb923c', dark: '#c2410c' },
  { id: 'sky', label: 'Cielo', light: '#bae6fd', main: '#38bdf8', dark: '#0369a1' },
  { id: 'berry', label: 'Fresa', light: '#fecdd3', main: '#fb7185', dark: '#be123c' },
  { id: 'gold', label: 'Miel', light: '#fef08a', main: '#facc15', dark: '#a16207' },
];

const BG_THEMES = [
  { id: 'forest', label: 'Bosque', top: '#142821', bottom: '#0a1411' },
  { id: 'night', label: 'Noche morada', top: '#23163b', bottom: '#110a1f' },
  { id: 'midnight', label: 'Medianoche', top: '#13213c', bottom: '#09101f' },
  { id: 'cream', label: 'Crema', top: '#f6efe4', bottom: '#e5d9c5' },
];

const ACCESSORIES = [
  { id: 'none', label: 'Sin accesorio' },
  { id: 'sprout', label: 'Brote tierno' },
  { id: 'crown', label: 'Corona' },
  { id: 'bow', label: 'Lacito' },
];

const EXPRESSIONS = [
  { id: 'happy', label: 'Feliz' },
  { id: 'wink', label: 'Guiño' },
  { id: 'excited', label: 'Radiante' },
];

const DEFAULT_CONFIG = {
  slimeColor: 'mint',
  bgTheme: 'forest',
  accessory: 'sprout',
  expression: 'happy',
};

function readSavedIconConfig() {
  try {
    const raw = localStorage.getItem(ICON_PREF_KEY);
    return raw ? { ...DEFAULT_CONFIG, ...JSON.parse(raw) } : DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderCustomSlimeIconDataUrl(config, size = 512) {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const s = size / 512;
  const slime = SLIME_COLORS.find((c) => c.id === config.slimeColor) || SLIME_COLORS[0];
  const bg = BG_THEMES.find((b) => b.id === config.bgTheme) || BG_THEMES[0];

  // Fondo redondeado
  const bgGrad = ctx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, bg.top);
  bgGrad.addColorStop(1, bg.bottom);
  drawRoundedRect(ctx, 0, 0, size, size, 112 * s);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Sombra bajo el Slime
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(256 * s, 412 * s, 134 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cuerpo del Slime
  const slimeGrad = ctx.createRadialGradient(
    210 * s,
    185 * s,
    24 * s,
    256 * s,
    275 * s,
    190 * s
  );
  slimeGrad.addColorStop(0, slime.light);
  slimeGrad.addColorStop(0.55, slime.main);
  slimeGrad.addColorStop(1, slime.dark);

  ctx.beginPath();
  ctx.moveTo(114 * s, 322 * s);
  ctx.bezierCurveTo(114 * s, 212 * s, 180 * s, 146 * s, 256 * s, 146 * s);
  ctx.bezierCurveTo(332 * s, 146 * s, 398 * s, 212 * s, 398 * s, 322 * s);
  ctx.bezierCurveTo(398 * s, 376 * s, 342 * s, 398 * s, 256 * s, 398 * s);
  ctx.bezierCurveTo(170 * s, 398 * s, 114 * s, 376 * s, 114 * s, 322 * s);
  ctx.closePath();
  ctx.fillStyle = slimeGrad;
  ctx.fill();

  // Brillo superior
  ctx.save();
  ctx.translate(194 * s, 205 * s);
  ctx.rotate((-24 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 36 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Accesorio
  if (config.accessory === 'sprout') {
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256 * s, 152 * s);
    ctx.quadraticCurveTo(254 * s, 112 * s, 262 * s, 96 * s);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(234 * s, 102 * s, 24 * s, 12 * s, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(282 * s, 102 * s, 24 * s, 12 * s, 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.accessory === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(198 * s, 152 * s);
    ctx.lineTo(212 * s, 96 * s);
    ctx.lineTo(238 * s, 126 * s);
    ctx.lineTo(256 * s, 88 * s);
    ctx.lineTo(274 * s, 126 * s);
    ctx.lineTo(300 * s, 96 * s);
    ctx.lineTo(314 * s, 152 * s);
    ctx.closePath();
    ctx.fill();
  } else if (config.accessory === 'bow') {
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(232 * s, 142 * s, 26 * s, 16 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(280 * s, 142 * s, 26 * s, 16 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath();
    ctx.arc(256 * s, 142 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mofletes
  ctx.fillStyle = 'rgba(244, 114, 182, 0.48)';
  ctx.beginPath();
  ctx.ellipse(174 * s, 306 * s, 18 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(338 * s, 306 * s, 18 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ojos y boca
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.lineWidth = 10 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (config.expression === 'excited') {
    // Ojos en arco alegre ^ ^
    ctx.beginPath();
    ctx.moveTo(190 * s, 290 * s);
    ctx.lineTo(208 * s, 270 * s);
    ctx.lineTo(226 * s, 290 * s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(286 * s, 290 * s);
    ctx.lineTo(304 * s, 270 * s);
    ctx.lineTo(322 * s, 290 * s);
    ctx.stroke();
  } else if (config.expression === 'wink') {
    ctx.beginPath();
    ctx.arc(208 * s, 284 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(203 * s, 278 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(286 * s, 286 * s);
    ctx.lineTo(304 * s, 272 * s);
    ctx.lineTo(322 * s, 286 * s);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(208 * s, 284 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(304 * s, 284 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(203 * s, 278 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(299 * s, 278 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sonrisa
  ctx.beginPath();
  ctx.moveTo(238 * s, 312 * s);
  ctx.quadraticCurveTo(256 * s, 330 * s, 274 * s, 312 * s);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

let activeManifestBlobUrl = '';

export function applyCustomAppIcon(config = readSavedIconConfig()) {
  if (typeof document === 'undefined') return '';
  const png512 = renderCustomSlimeIconDataUrl(config, 512);
  const png192 = renderCustomSlimeIconDataUrl(config, 192);
  if (!png512) return '';

  const bg = BG_THEMES.find((b) => b.id === config.bgTheme) || BG_THEMES[0];

  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) iconLink.setAttribute('href', png192);

  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIcon) appleIcon.setAttribute('href', png512);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', bg.top);

  const manifestObj = {
    name: 'Mariva Mood',
    short_name: 'Mariva Mood',
    description: 'Catálogo compartido de películas, series y planes con tu Slime',
    start_url: `${window.location.origin}/`,
    scope: `${window.location.origin}/`,
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: bg.bottom,
    theme_color: bg.top,
    icons: [
      { src: png192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: png512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  };

  try {
    if (activeManifestBlobUrl) URL.revokeObjectURL(activeManifestBlobUrl);
    const blob = new Blob([JSON.stringify(manifestObj)], {
      type: 'application/manifest+json',
    });
    activeManifestBlobUrl = URL.createObjectURL(blob);
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) manifestLink.setAttribute('href', activeManifestBlobUrl);
  } catch {
    // Fallback al manifest estático si el navegador restringe blobs
  }

  return png512;
}

export default function InstallAppModal({
  open,
  onClose,
  deferredPrompt,
  onTriggerInstall,
}) {
  const [config, setConfig] = useState(() => readSavedIconConfig());
  const [savedNotice, setSavedNotice] = useState('');

  const previewDataUrl = useMemo(() => {
    if (!open) return '';
    return renderCustomSlimeIconDataUrl(config, 256);
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    applyCustomAppIcon(config);
  }, [open, config]);

  if (!open) return null;

  function updateField(field, value) {
    const next = { ...config, [field]: value };
    setConfig(next);
    try {
      localStorage.setItem(ICON_PREF_KEY, JSON.stringify(next));
    } catch {
      // Ignorar
    }
    applyCustomAppIcon(next);
    setSavedNotice('Icono actualizado para la instalación.');
  }

  function handleDownloadPng() {
    const fullPng = renderCustomSlimeIconDataUrl(config, 512);
    if (!fullPng) return;
    const a = document.createElement('a');
    a.href = fullPng;
    a.download = 'mariva-mood-icono.png';
    a.click();
  }

  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Personalizar e instalar Mariva Mood"
      onClick={onClose}
    >
      <div
        className="liquid-card modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div className="modal-header-info">
            <div className="hero-eyebrow">Aplicación móvil y PC</div>
            <h3 className="panel-title">Personalizar icono e instalar</h3>
          </div>
          <button
            type="button"
            className="mini-btn modal-close-btn"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <div className="icon-customizer-box">
          <div className="icon-preview-column">
            {previewDataUrl && (
              <img
                src={previewDataUrl}
                alt="Vista previa del icono de Mariva Mood"
                className="app-icon-preview-img"
              />
            )}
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
                      style={{ backgroundColor: c.main }}
                    />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Fondo del icono</span>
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
                      style={{ backgroundColor: b.top }}
                    />
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Accesorio y cara</span>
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
              Se instalará en tu dispositivo con el icono que acabas de elegir.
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
              Pulsa el menú <strong>⋮</strong> arriba a la derecha y elige{' '}
              <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.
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