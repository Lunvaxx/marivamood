import { useId, useState } from 'react';

function renderSlimeAccessory(accessory, accentColor) {
  switch (accessory) {
    case 'bow':
      return (
        <g transform="translate(138, 72) rotate(18)">
          <path d="M0 0 L-16 -10 Q-20 0 -16 10 Z" fill="#ff7aa8" stroke="#fff" strokeWidth="1.5" />
          <path d="M0 0 L16 -10 Q20 0 16 10 Z" fill="#ff7aa8" stroke="#fff" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="4.5" fill="#ffd1e2" stroke="#fff" strokeWidth="1.4" />
        </g>
      );

    case 'sprout':
      return (
        <g transform="translate(100, 62)">
          <path d="M0 10 Q-2 -4 0 -14" stroke="#6ee7b7" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M0 -8 Q-14 -18 -18 -6 Q-10 -1 0 -8 Z" fill="#34d399" stroke="#ecfdf5" strokeWidth="1.3" />
          <path d="M0 -11 Q14 -21 18 -9 Q10 -4 0 -11 Z" fill="#6ee7b7" stroke="#ecfdf5" strokeWidth="1.3" />
        </g>
      );

    case 'glasses':
      return (
        <g transform="translate(100, 122)">
          <circle cx="-24" cy="0" r="14" fill="rgba(255,255,255,0.14)" stroke="#f8fafc" strokeWidth="2.8" />
          <circle cx="24" cy="0" r="14" fill="rgba(255,255,255,0.14)" stroke="#f8fafc" strokeWidth="2.8" />
          <path d="M-10 0 Q0 -4 10 0" stroke="#f8fafc" strokeWidth="2.6" fill="none" />
          <path d="M-30 -6 L-22 -10" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18 -6 L26 -10" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case '3d_glasses':
      return (
        <g transform="translate(100, 122)">
          <rect x="-40" y="-11" width="80" height="22" rx="6" fill="#f8fafc" />
          <rect x="-35" y="-7" width="30" height="14" rx="3" fill="#38bdf8" fillOpacity="0.82" />
          <rect x="5" y="-7" width="30" height="14" rx="3" fill="#fb7185" fillOpacity="0.82" />
        </g>
      );

    case 'headphones':
      return (
        <g>
          <path
            d="M32 118 C32 64, 168 64, 168 118"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <rect x="21" y="104" width="16" height="32" rx="8" fill={accentColor} stroke="#fff" strokeWidth="2" />
          <rect x="163" y="104" width="16" height="32" rx="8" fill={accentColor} stroke="#fff" strokeWidth="2" />
        </g>
      );

    case 'beret':
      return (
        <g transform="translate(96, 66) rotate(-10)">
          <ellipse cx="0" cy="4" rx="38" ry="12" fill="#f43f5e" stroke="#ffe4e6" strokeWidth="1.8" />
          <path d="M-2 -8 L2 -15" stroke="#ffe4e6" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );

    case 'sleep_cap':
      return (
        <g transform="translate(102, 64)">
          <path
            d="M-36 10 Q0 -30 42 -6 Q26 8 38 20 Q12 10 -36 10 Z"
            fill="#6366f1"
            stroke="#e0e7ff"
            strokeWidth="1.8"
          />
          <circle cx="40" cy="22" r="6" fill="#fef08a" stroke="#fff" strokeWidth="1.4" />
        </g>
      );

    case 'cat_ears':
      return (
        <g>
          <path d="M48 88 L36 52 L74 72 Z" fill={accentColor} stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M51 82 L43 60 L67 73 Z" fill="#fda4af" />
          <path d="M152 88 L164 52 L126 72 Z" fill={accentColor} stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M149 82 L157 60 L133 73 Z" fill="#fda4af" />
        </g>
      );

    case 'halo':
      return (
        <ellipse
          cx="100"
          cy="48"
          rx="34"
          ry="8"
          fill="none"
          stroke="#fde047"
          strokeWidth="3.5"
          style={{ filter: 'drop-shadow(0 0 8px rgba(253, 224, 71, 0.8))' }}
        />
      );

    case 'crown':
      return (
        <g transform="translate(100, 60)">
          <path
            d="M-24 10 L-28 -12 L-11 0 L0 -18 L11 0 L28 -12 L24 10 Z"
            fill="#facc15"
            stroke="#fef9c3"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-4" r="2.6" fill="#fb7185" />
        </g>
      );

    case 'celestial_crown':
      return (
        <g transform="translate(100, 58)">
          <ellipse cx="0" cy="-18" rx="34" ry="7" fill="none" stroke="#a5f3fc" strokeWidth="2" opacity="0.85" />
          <path
            d="M-26 12 L-30 -12 L-12 1 L0 -20 L12 1 L30 -12 L26 12 Z"
            fill="#fde047"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-3" r="3.2" fill="#38bdf8" />
          <circle cx="-15" cy="2" r="2" fill="#f472b6" />
          <circle cx="15" cy="2" r="2" fill="#f472b6" />
        </g>
      );

    case 'scarf':
      return (
        <g>
          <path
            d="M32 148 Q100 164 168 148 L164 160 Q100 175 36 160 Z"
            fill="#fb7185"
            stroke="#ffe4e6"
            strokeWidth="1.6"
          />
          <path
            d="M132 155 L142 178 L126 181 L120 157 Z"
            fill="#f43f5e"
            stroke="#ffe4e6"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'sparkle_aura':
      return (
        <g fill="#fef08a" stroke="#ffffff" strokeWidth="1">
          <path d="M24 80 L27 88 L35 91 L27 94 L24 102 L21 94 L13 91 L21 88 Z" />
          <path d="M176 74 L178 80 L184 82 L178 84 L176 90 L174 84 L168 82 L174 80 Z" />
          <circle cx="32" cy="152" r="3" />
          <circle cx="170" cy="148" r="3.5" />
        </g>
      );

    case 'flower_crown':
      return (
        <g transform="translate(100, 72)">
          <path d="M-40 8 Q0 -6 40 8" stroke="#4ade80" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="-28" cy="4" r="6" fill="#f472b6" />
          <circle cx="-28" cy="4" r="2.2" fill="#fef08a" />
          <circle cx="0" cy="0" r="7" fill="#ffffff" />
          <circle cx="0" cy="0" r="2.6" fill="#facc15" />
          <circle cx="28" cy="4" r="6" fill="#a78bfa" />
          <circle cx="28" cy="4" r="2.2" fill="#fef08a" />
        </g>
      );

    default:
      return null;
  }
}

export function SlimeFigure({
  palette,
  mood = 'happy',
  size = 152,
  accessory = 'none',
  flipX = false,
  isGrabbed = false,
  questionTail = false,
  lookOffset = { x: 0, y: 0 },
}) {
  const uid = useId().replace(/:/g, '');
  const accent = palette?.accent || '#b68aff';
  const swatch = palette?.swatch || accent;
  const activeMood = isGrabbed ? 'excited' : mood;

  const rawX = Math.max(-11, Math.min(11, Number(lookOffset?.x) || 0));
  const rawY = Math.max(-8, Math.min(8, Number(lookOffset?.y) || 0));
  const eyeX = flipX ? -rawX : rawX;
  const eyeY = rawY;
  const faceX = eyeX * 0.42;
  const faceY = eyeY * 0.42;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      className="slime-svg"
      style={{
        background: 'transparent',
        filter: isGrabbed
          ? 'drop-shadow(0 16px 24px rgba(0, 0, 0, 0.38))'
          : 'drop-shadow(0 10px 20px rgba(0, 0, 0, 0.30))',
        transform: flipX ? 'scaleX(-1)' : undefined,
      }}
    >
      <defs>
        <radialGradient id={`slime-body-${uid}`} cx="36%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
          <stop offset="34%" stopColor={swatch} stopOpacity="0.95" />
          <stop offset="100%" stopColor={accent} stopOpacity="1" />
        </radialGradient>
      </defs>

      {/* Sombra ancha bajo la base tipo Rimuru */}
      <ellipse
        cx="100"
        cy="173"
        rx={isGrabbed ? 42 : 70}
        ry={isGrabbed ? 6 : 11}
        fill={isGrabbed ? 'rgba(0, 0, 0, 0.12)' : 'rgba(0, 0, 0, 0.28)'}
        style={{ transition: 'all 180ms ease' }}
      />

      {/* Interrogación gelatinosa */}
      {questionTail && (
        <g className="slime-question-tail">
          <path
            d="M158 70 C157 60, 168 55, 178 50 C192 42, 193 25, 175 23 C160 21, 148 30, 151 41 C153 47, 161 46, 162 40 C163 34, 169 32, 174 33 C179 34, 178 41, 169 46 C158 51, 149 58, 151 70 Z"
            fill={`url(#slime-body-${uid})`}
            stroke="rgba(255, 255, 255, 0.62)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M162 28 Q173 26 181 32"
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="154" cy="80" r="8.5" fill={`url(#slime-body-${uid})`} stroke="rgba(255, 255, 255, 0.62)" strokeWidth="2.2" />
        </g>
      )}

      {/* Cuerpo gelatinoso ancho y bajito estilo Rimuru */}
      <path
        d="M26 142 C24 96, 56 68, 100 68 C144 68, 176 96, 174 142 C172 164, 146 170, 100 170 C54 170, 28 164, 26 142 Z"
        fill={`url(#slime-body-${uid})`}
        stroke="rgba(255, 255, 255, 0.58)"
        strokeWidth="2.4"
      />

      {/* Brillo especular suave */}
      <path
        d="M58 88 Q78 76 102 78"
        stroke="rgba(255, 255, 255, 0.68)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="48" cy="100" r="3.2" fill="rgba(255, 255, 255, 0.58)" />

      {/* Mofletes */}
      <ellipse cx={58 + faceX} cy={133 + faceY} rx="9" ry="5" fill="rgba(255, 120, 160, 0.44)" />
      <ellipse cx={142 + faceX} cy={133 + faceY} rx="9" ry="5" fill="rgba(255, 120, 160, 0.44)" />

      {/* Ojos */}
      {activeMood === 'thinking' ? (
        <>
          <path
            d={`M${66 + eyeX * 0.5} ${116 + eyeY * 0.5} L${83 + eyeX * 0.5} ${121 + eyeY * 0.5} L${66 + eyeX * 0.5} ${126 + eyeY * 0.5}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M${134 + eyeX * 0.5} ${116 + eyeY * 0.5} L${117 + eyeX * 0.5} ${121 + eyeY * 0.5} L${134 + eyeX * 0.5} ${126 + eyeY * 0.5}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : activeMood === 'sleepy' ? (
        <>
          <path
            d={`M${68 + eyeX * 0.7} ${121 + eyeY * 0.7} Q${76 + eyeX * 0.7} ${127 + eyeY * 0.7} ${84 + eyeX * 0.7} ${121 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d={`M${116 + eyeX * 0.7} ${121 + eyeY * 0.7} Q${124 + eyeX * 0.7} ${127 + eyeY * 0.7} ${132 + eyeX * 0.7} ${121 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      ) : activeMood === 'excited' ? (
        <>
          <path
            d={`M${66 + eyeX * 0.7} ${123 + eyeY * 0.7} Q${76 + eyeX * 0.7} ${113 + eyeY * 0.7} ${86 + eyeX * 0.7} ${123 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M${114 + eyeX * 0.7} ${123 + eyeY * 0.7} Q${124 + eyeX * 0.7} ${113 + eyeY * 0.7} ${134 + eyeX * 0.7} ${123 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          <circle cx={76 + eyeX} cy={121 + eyeY} r="7" fill="#1e1b2e" />
          <circle cx={78.2 + eyeX * 1.18} cy={118.2 + eyeY * 1.18} r="2.4" fill="#ffffff" />
          <circle cx={124 + eyeX} cy={121 + eyeY} r="7" fill="#1e1b2e" />
          <circle cx={126.2 + eyeX * 1.18} cy={118.2 + eyeY * 1.18} r="2.4" fill="#ffffff" />
        </>
      )}

      {/* Boquita */}
      {activeMood === 'thinking' ? (
        <path
          d={`M${93 + faceX * 0.8} ${134 + faceY * 0.8} Q${100 + faceX * 0.8} ${130 + faceY * 0.8} ${107 + faceX * 0.8} ${134 + faceY * 0.8}`}
          stroke="#1e1b2e"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />
      ) : activeMood === 'excited' ? (
        <path
          d={`M${92 + faceX * 0.8} ${132 + faceY * 0.8} Q${100 + faceX * 0.8} ${143 + faceY * 0.8} ${108 + faceX * 0.8} ${132 + faceY * 0.8} Z`}
          fill="#1e1b2e"
        />
      ) : activeMood === 'calm' ? (
        <path
          d={`M${94 + faceX * 0.8} ${134 + faceY * 0.8} L${106 + faceX * 0.8} ${134 + faceY * 0.8}`}
          stroke="#1e1b2e"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d={`M${92 + faceX * 0.8} ${132 + faceY * 0.8} Q${100 + faceX * 0.8} ${140 + faceY * 0.8} ${108 + faceX * 0.8} ${132 + faceY * 0.8}`}
          stroke="#1e1b2e"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {renderSlimeAccessory(accessory, accent)}
    </svg>
  );
}

export default function SlimeMascot({
  palette,
  mood = 'happy',
  message = '',
  size = 152,
  accessory = 'none',
  questionTail = false,
  lookOffset,
  onInteract,
}) {
  const [squishing, setSquishing] = useState(false);

  function handleClick() {
    setSquishing(true);
    window.setTimeout(() => setSquishing(false), 320);
    if (onInteract) onInteract();
  }

  return (
    <div className="slime-stage">
      <button
        type="button"
        className={`slime-btn ${squishing ? 'is-squishing' : ''}`}
        onClick={handleClick}
        aria-label="Interactuar con el Slime de la cabaña"
        title="Haz clic para mimar al Slime"
        style={{
          background: 'transparent',
          border: 'none',
          padding: 0,
          boxShadow: 'none',
          appearance: 'none',
          WebkitAppearance: 'none',
          outline: 'none',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <SlimeFigure
          palette={palette}
          mood={mood}
          size={size}
          accessory={accessory}
          questionTail={questionTail}
          lookOffset={lookOffset}
        />
      </button>

      {message && <div className="slime-bubble">{message}</div>}
    </div>
  );
}