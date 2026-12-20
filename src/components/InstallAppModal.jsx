import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  applyCustomAppIcon,
  DEFAULT_ICON_CONFIG,
  loadSavedAppIconConfig,
  renderSlimeIconDataUrl,
  saveAppIconConfig,
  SLIME_BG_PRESETS,
  SLIME_COLOR_PRESETS,
  SLIME_EXTRAS,
} from '../lib/appIconCustomizer.js';

function detectPlatform() {
  if (typeof navigator === 'undefined') return 'android';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export default function InstallAppModal({ open, onClose, deferredPrompt, onTriggerInstall }) {
  const [config, setConfig] = useState(() => loadSavedAppIconConfig());
  const [guideTab, setGuideTab] = useState(() => detectPlatform());
  const [appliedToast, setAppliedToast] = useState(false);

  useEffect(() => {
    saveAppIconConfig(config);
    applyCustomAppIcon(config);
    setAppliedToast(true);
    const timer = setTimeout(() => setAppliedToast(false), 1800);
    return () => clearTimeout(timer);
  }, [config]);

  const previewUrl = useMemo(() => {
    if (typeof document === 'undefined') return '';
    return renderSlimeIconDataUrl(config, 256, true);
  }, [config]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Personalizar e instalar app"
      onClick={onClose}
    >
      <div
        className="liquid-card modal-card install-app-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div className="modal-header-info">
            <div className="hero-eyebrow">Acceso directo en tu móvil</div>
            <h3 className="panel-title">Personalizar e instalar app</h3>
          </div>
          <button type="button" className="mini-btn modal-close-btn" onClick={onClose}>
            Cerrar
          </button>
        </div>

        <p className="panel-subtitle">
          Elige cómo quieres que se vea tu slime en la pantalla de inicio antes de instalarla.
          Esto solo cambia el icono de la app, no la web.
        </p>

        <div className="install-preview-card">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Vista previa del icono de la app"
              className="install-preview-icon"
            />
          )}
          <div className="install-preview-label">
            {config.appName.trim() || 'Mariva Mood'}
          </div>
          <div className="install-preview-status">
            {appliedToast ? 'Icono actualizado ✓' : 'Vista previa en pantalla de inicio'}
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">1. Color del slime</div>
          <div className="slime-swatches-row">
            {SLIME_COLOR_PRESETS.map((preset) => {
              const isSelected = config.color.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`slime-swatch-btn ${isSelected ? 'is-selected' : ''}`}
                  style={{ backgroundColor: preset.hex }}
                  title={preset.name}
                  aria-label={preset.name}
                  onClick={() => setConfig((prev) => ({ ...prev, color: preset.hex }))}
                />
              );
            })}

            <label className="slime-custom-color-btn" title="Elegir cualquier color">
              <span>+</span>
              <input
                type="color"
                value={config.color}
                onChange={(e) => setConfig((prev) => ({ ...prev, color: e.target.value }))}
                aria-label="Selector de color personalizado"
              />
            </label>
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">2. Fondo del icono</div>
          <div className="filter-pills">
            {SLIME_BG_PRESETS.map((bg) => (
              <button
                key={bg.id}
                type="button"
                className={`chip chip-btn ${config.bgId === bg.id ? 'is-active' : ''}`}
                onClick={() => setConfig((prev) => ({ ...prev, bgId: bg.id }))}
              >
                {bg.name}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">3. Detalle del slime</div>
          <div className="filter-pills">
            {SLIME_EXTRAS.map((extra) => (
              <button
                key={extra.id}
                type="button"
                className={`chip chip-btn ${config.extra === extra.id ? 'is-active' : ''}`}
                onClick={() => setConfig((prev) => ({ ...prev, extra: extra.id }))}
              >
                {extra.name}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="custom-app-name">
            4. Nombre debajo del icono
          </label>
          <div className="install-name-row">
            <input
              id="custom-app-name"
              type="text"
              maxLength={24}
              className="field-input"
              placeholder="Mariva Mood"
              value={config.appName}
              onChange={(e) => setConfig((prev) => ({ ...prev, appName: e.target.value }))}
            />
            <button
              type="button"
              className="mini-btn"
              onClick={() => setConfig({ ...DEFAULT_ICON_CONFIG })}
            >
              Restablecer
            </button>
          </div>
        </div>

        {deferredPrompt && (
          <button type="button" className="btn-primary install-now-btn" onClick={onTriggerInstall}>
            Instalar app ahora con este slime
          </button>
        )}

        <div className="custom-list-box install-steps-box">
          <div className="category-group-label">CÓMO INSTALARLA PASO A PASO</div>

          <div className="filter-pills">
            <button
              type="button"
              className={`chip chip-btn ${guideTab === 'android' ? 'is-active' : ''}`}
              onClick={() => setGuideTab('android')}
            >
              Android
            </button>
            <button
              type="button"
              className={`chip chip-btn ${guideTab === 'ios' ? 'is-active' : ''}`}
              onClick={() => setGuideTab('ios')}
            >
              iPhone / iPad
            </button>
            <button
              type="button"
              className={`chip chip-btn ${guideTab === 'desktop' ? 'is-active' : ''}`}
              onClick={() => setGuideTab('desktop')}
            >
              Ordenador
            </button>
          </div>

          {guideTab === 'android' && (
            <ol className="install-steps-list">
              <li>
                <strong>Paso 1:</strong> Elige arriba el color y detalle de tu slime.
              </li>
              <li>
                <strong>Paso 2:</strong> Pulsa los <strong>3 puntitos (⋮)</strong> arriba a la
                derecha en Chrome.
              </li>
              <li>
                <strong>Paso 3:</strong> Toca <strong>«Instalar aplicación»</strong> o{' '}
                <strong>«Añadir a pantalla de inicio»</strong>.
              </li>
              <li>
                <strong>Paso 4:</strong> Pulsa <strong>«Instalar»</strong> y verás tu slime en
                el menú del móvil.
              </li>
            </ol>
          )}

          {guideTab === 'ios' && (
            <ol className="install-steps-list">
              <li>
                <strong>Paso 1:</strong> Abre esta página en <strong>Safari</strong> y elige el
                color de tu slime arriba.
              </li>
              <li>
                <strong>Paso 2:</strong> Pulsa el botón <strong>Compartir (□↑)</strong> en la
                barra inferior de Safari.
              </li>
              <li>
                <strong>Paso 3:</strong> Baja y toca{' '}
                <strong>«Añadir a pantalla de inicio»</strong>.
              </li>
              <li>
                <strong>Paso 4:</strong> Pulsa <strong>«Añadir»</strong> arriba a la derecha.
              </li>
            </ol>
          )}

          {guideTab === 'desktop' && (
            <ol className="install-steps-list">
              <li>
                <strong>Paso 1:</strong> Elige el color y nombre de tu slime arriba.
              </li>
              <li>
                <strong>Paso 2:</strong> Pulsa el icono de <strong>Instalar</strong> en la barra
                de direcciones (o en los <strong>3 puntitos ⋮ → Guardar y compartir → Instalar</strong>).
              </li>
              <li>
                <strong>Paso 3:</strong> Confirma en <strong>«Instalar»</strong> para abrirla como
                app independiente.
              </li>
            </ol>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}