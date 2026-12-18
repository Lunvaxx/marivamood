import { PALETTES } from '../lib/palettes.js';

export default function ThemeDock({
  activePaletteId,
  themeMode,
  onSelectPalette,
  onSelectMode,
}) {
  return (
    <section className="liquid-card panel-card">
      <div>
        <h2 className="panel-title">Ambiente de la cabaña</h2>
        <p className="panel-subtitle">
          El cambio se guarda en este dispositivo y actualiza el manifiesto y el icono de la app.
        </p>
      </div>

      <div className="mode-switch" role="group" aria-label="Elegir día o noche">
        <button
          type="button"
          className={`mode-option ${themeMode === 'night' ? 'is-active' : ''}`}
          onClick={() => onSelectMode('night')}
        >
          Noche y fogata
        </button>
        <button
          type="button"
          className={`mode-option ${themeMode === 'day' ? 'is-active' : ''}`}
          onClick={() => onSelectMode('day')}
        >
          Día tranquilo
        </button>
      </div>

      <div className="swatch-row" role="group" aria-label="Elegir paleta de color">
        {PALETTES.map((palette) => (
          <button
            key={palette.id}
            type="button"
            className={`swatch-btn ${activePaletteId === palette.id ? 'is-active' : ''}`}
            onClick={() => onSelectPalette(palette.id)}
          >
            <span className="swatch-orb" style={{ background: palette.swatch }} />
            <span>{palette.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}