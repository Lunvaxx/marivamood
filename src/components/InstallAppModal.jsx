import { createPortal } from 'react-dom';

export default function InstallAppModal({
  open,
  onClose,
  deferredPrompt,
  onTriggerInstall,
}) {
  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Instalar Mariva Mood"
      onClick={onClose}
    >
      <div
        className="liquid-card modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div className="modal-header-info">
            <div className="hero-eyebrow">Aplicación PWA</div>
            <h3 className="panel-title">Instalar Mariva Mood</h3>
          </div>
          <button
            type="button"
            className="mini-btn modal-close-btn"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <p className="hero-copy">
          Instala Mariva Mood en tu móvil o PC para abrirla en pantalla completa con el icono
          del Slime y sin barras del navegador.
        </p>

        {deferredPrompt && (
          <div className="custom-list-box">
            <div className="search-result-title">Instalación directa disponible</div>
            <p className="panel-subtitle">
              Tu navegador permite instalar la aplicación con un solo toque.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                await onTriggerInstall();
                onClose();
              }}
            >
              Instalar ahora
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