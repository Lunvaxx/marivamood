import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const ICON_PREF_KEY = 'marivamood_custom_app_icon_v3';

const ICON_THEMES = [
  { id: 'mint', label: 'Menta', dot: '#34d399', themeColor: '#13201E' },
  { id: 'sage', label: 'Matcha', dot: '#86efac', themeColor: '#172017' },
  { id: 'aqua', label: 'Turquesa', dot: '#2dd4bf', themeColor: '#111F22' },
  { id: 'sky', label: 'Cielo', dot: '#38bdf8', themeColor: '#131B24' },
  { id: 'indigo', label: 'Índigo', dot: '#818cf8', themeColor: '#131624' },
  { id: 'lavender', label: 'Lavanda', dot: '#c084fc', themeColor: '#191624' },
  { id: 'berry', label: 'Frambuesa', dot: '#f472b6', themeColor: '#21141B' },
  { id: 'cherry', label: 'Cereza', dot: '#fb7185', themeColor: '#211216' },
  { id: 'coral', label: 'Coral', dot: '#fda4af', themeColor: '#221515' },
  { id: 'peach', label: 'Melocotón', dot: '#fb923c', themeColor: '#211715' },
  { id: 'honey', label: 'Miel', dot: '#facc15', themeColor: '#211C12' },
  { id: 'pearl', label: 'Perla', dot: '#e2e8f0', themeColor: '#181B20' },
];

function readSavedIconColor() {
  try {
    const saved = localStorage.getItem(ICON_PREF_KEY) || 'mint';
    return ICON_THEMES.some((t) => t.id === saved) ? saved : 'mint';
  } catch {
    return 'mint';
  }
}

export function applyCustomAppIcon(colorId = readSavedIconColor()) {
  if (typeof document === 'undefined') return '';
  const selected = ICON_THEMES.find((t) => t.id === colorId) || ICON_THEMES[0];
  const icon192 = `/icons/icon-${selected.id}-192.png`;
  const icon512 = `/icons/icon-${selected.id}-512.png`;

  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) iconLink.setAttribute('href', icon192);

  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIcon) appleIcon.setAttribute('href', icon512);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', selected.themeColor);

  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink) {
    manifestLink.setAttribute('href', `/api/manifest?color=${selected.id}`);
  }

  return icon512;
}

export default function InstallAppModal({
  open,
  onClose,
  deferredPrompt,
  onTriggerInstall,
}) {
  const [selectedColor, setSelectedColor] = useState(() => readSavedIconColor());
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    applyCustomAppIcon(selectedColor);
  }, [open, selectedColor]);

  if (!open) return null;

  const activeTheme =
    ICON_THEMES.find((t) => t.id === selectedColor) || ICON_THEMES[0];
  const previewSrc = `/icons/icon-${activeTheme.id}-512.png`;

  function handleSelectColor(id, label) {
    setSelectedColor(id);
    try {
      localStorage.setItem(ICON_PREF_KEY, id);
    } catch {
      // Ignorar
    }
    applyCustomAppIcon(id);
    setSavedNotice(`Icono «${label}» seleccionado.`);
  }

  function handleRandomize() {
    const others = ICON_THEMES.filter((t) => t.id !== selectedColor);
    const pick = others[Math.floor(Math.random() * others.length)] || ICON_THEMES[0];
    handleSelectColor(pick.id, pick.label);
  }

  function handleDownloadPng() {
    const a = document.createElement('a');
    a.href = previewSrc;
    a.download = `mariva-mood-${activeTheme.id}.png`;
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
            <div className="hero-eyebrow">Aplicación móvil y PC</div>
            <h3 className="panel-title">Elige tu icono e instala la app</h3>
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
            <img
              src={previewSrc}
              alt={`Icono ${activeTheme.label} de Mariva Mood`}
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
              <span className="field-label">
                Color oficial del icono ({ICON_THEMES.length} disponibles)
              </span>
              <div className="filter-pills">
                {ICON_THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`chip chip-btn ${selectedColor === item.id ? 'is-active' : ''}`}
                    onClick={() => handleSelectColor(item.id, item.label)}
                  >
                    <span
                      className="swatch-dot"
                      style={{ backgroundColor: item.dot }}
                    />
                    {item.label}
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
            </div>

            {savedNotice && <div className="panel-subtitle">{savedNotice}</div>}
          </div>
        </div>

        {deferredPrompt && (
          <div className="custom-list-box">
            <div className="search-result-title">Instalación directa disponible</div>
            <p className="panel-subtitle">
              Pulsa el botón para instalarla como aplicación nativa limpia sin iconos del
              navegador encima.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                await onTriggerInstall();
                onClose();
              }}
            >
              Instalar ahora ({activeTheme.label})
            </button>
          </div>
        )}

        <div className="install-steps-grid">
          <div className="rooms-guide-card">
            <div className="search-result-title">Android (Chrome / Edge)</div>
            <p className="panel-subtitle">
              Borra primero cualquier acceso directo viejo con el símbolo de Chrome. Luego abre
              el menú <strong>⋮</strong> y pulsa <strong>«Instalar aplicación»</strong> para que
              aparezca el icono limpio.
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