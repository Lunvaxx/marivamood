import { useId, useState } from 'react';

function renderSlimeAccessory(accessory, accentColor) {
  switch (accessory) {
    case 'bow':
      return (
        <g transform="translate(132, 54) rotate(18)">
          <path d="M0 0 L-16 -10 Q-20 0 -16 10 Z" fill="#ff7aa8" stroke="#fff" strokeWidth="1.5" />
          <path d="M0 0 L16 -10 Q20 0 16 10 Z" fill="#ff7aa8" stroke="#fff" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="4.5" fill="#ffd1e2" stroke="#fff" strokeWidth="1.4" />
        </g>
      );

    case 'sprout':
      return (
        <g transform="translate(100, 44)">
          <path d="M0 10 Q-2 -4 0 -14" stroke="#6ee7b7" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M0 -8 Q-14 -18 -18 -6 Q-10 -1 0 -8 Z" fill="#34d399" stroke="#ecfdf5" strokeWidth="1.3" />
          <path d="M0 -11 Q14 -21 18 -9 Q10 -4 0 -11 Z" fill="#6ee7b7" stroke="#ecfdf5" strokeWidth="1.3" />
        </g>
      );

    case 'glasses':
      return (
        <g transform="translate(100, 114)">
          <circle cx="-22" cy="0" r="14" fill="rgba(255,255,255,0.14)" stroke="#f8fafc" strokeWidth="2.8" />
          <circle cx="22" cy="0" r="14" fill="rgba(255,255,255,0.14)" stroke="#f8fafc" strokeWidth="2.8" />
          <path d="M-8 0 Q0 -4 8 0" stroke="#f8fafc" strokeWidth="2.6" fill="none" />
          <path d="M-28 -6 L-20 -10" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 -6 L24 -10" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case '3d_glasses':
      return (
        <g transform="translate(100, 114)">
          <rect x="-38" y="-11" width="76" height="22" rx="6" fill="#f8fafc" />
          <rect x="-33" y="-7" width="28" height="14" rx="3" fill="#38bdf8" fillOpacity="0.82" />
          <rect x="5" y="-7" width="28" height="14" rx="3" fill="#fb7185" fillOpacity="0.82" />
        </g>
      );

    case 'headphones':
      return (
        <g>
          <path
            d="M44 106 C44 52, 156 52, 156 106"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <rect x="33" y="92" width="16" height="32" rx="8" fill={accentColor} stroke="#fff" strokeWidth="2" />
          <rect x="151" y="92" width="16" height="32" rx="8" fill={accentColor} stroke="#fff" strokeWidth="2" />
        </g>
      );

    case 'beret':
      return (
        <g transform="translate(96, 48) rotate(-10)">
          <ellipse cx="0" cy="4" rx="36" ry="13" fill="#f43f5e" stroke="#ffe4e6" strokeWidth="1.8" />
          <path d="M-2 -9 L2 -16" stroke="#ffe4e6" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );

    case 'sleep_cap':
      return (
        <g transform="translate(102, 46)">
          <path
            d="M-32 10 Q0 -34 38 -8 Q24 6 34 18 Q10 10 -32 10 Z"
            fill="#6366f1"
            stroke="#e0e7ff"
            strokeWidth="1.8"
          />
          <circle cx="36" cy="20" r="6" fill="#fef08a" stroke="#fff" strokeWidth="1.4" />
        </g>
      );

    case 'cat_ears':
      return (
        <g>
          <path d="M56 72 L46 36 L80 56 Z" fill={accentColor} stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M59 66 L53 45 L73 57 Z" fill="#fda4af" />
          <path d="M144 72 L154 36 L120 56 Z" fill={accentColor} stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M141 66 L147 45 L127 57 Z" fill="#fda4af" />
        </g>
      );

    case 'halo':
      return (
        <ellipse
          cx="100"
          cy="30"
          rx="32"
          ry="8"
          fill="none"
          stroke="#fde047"
          strokeWidth="3.5"
          style={{ filter: 'drop-shadow(0 0 8px rgba(253, 224, 71, 0.8))' }}
        />
      );

    case 'crown':
      return (
        <g transform="translate(100, 42)">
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
        <g transform="translate(100, 40)">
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
            d="M46 144 Q100 160 154 144 L150 157 Q100 172 50 157 Z"
            fill="#fb7185"
            stroke="#ffe4e6"
            strokeWidth="1.6"
          />
          <path
            d="M124 152 L134 176 L118 179 L112 154 Z"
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
          <path d="M36 68 L39 76 L47 79 L39 82 L36 90 L33 82 L25 79 L33 76 Z" />
          <path d="M164 62 L166 68 L172 70 L166 72 L164 78 L162 72 L156 70 L162 68 Z" />
          <circle cx="46" cy="144" r="3" />
          <circle cx="156" cy="140" r="3.5" />
        </g>
      );

    case 'flower_crown':
      return (
        <g transform="translate(100, 56)">
          <path d="M-36 8 Q0 -6 36 8" stroke="#4ade80" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="-26" cy="4" r="6" fill="#f472b6" />
          <circle cx="-26" cy="4" r="2.2" fill="#fef08a" />
          <circle cx="0" cy="0" r="7" fill="#ffffff" />
          <circle cx="0" cy="0" r="2.6" fill="#facc15" />
          <circle cx="26" cy="4" r="6" fill="#a78bfa" />
          <circle cx="26" cy="4" r="2.2" fill="#fef08a" />
        </g>
      );

    default:
      return null;
  }
}

export function SlimeFigure({
  palette,
  mood = 'happy',
  size = 192,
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
          ? 'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.42))'
          : 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.34))',
        transform: flipX ? 'scaleX(-1)' : undefined,
      }}
    >
      <defs>
        <radialGradient id={`slime-body-${uid}`} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="32%" stopColor={swatch} stopOpacity="0.95" />
          <stop offset="100%" stopColor={accent} stopOpacity="1" />
        </radialGradient>
      </defs>

      {/* Sombra en el suelo */}
      <ellipse
        cx="100"
        cy="176"
        rx={isGrabbed ? 34 : 58}
        ry={isGrabbed ? 6 : 11}
        fill={isGrabbed ? 'rgba(0, 0, 0, 0.12)' : 'rgba(0, 0, 0, 0.28)'}
        style={{ transition: 'all 180ms ease' }}
      />

      {/* Interrogación gelatinosa formada con su propio cuerpo */}
      {questionTail && (
        <g className="slime-question-tail">
          {/* Gancho superior del signo de interrogación */}
          <path
            d="M153 56 C152 46, 163 41, 173 36 C187 28, 188 11, 170 9 C155 7, 143 16, 146 27 C148 33, 156 32, 157 26 C158 20, 164 18, 169 19 C174 20, 173 27, 164 32 C153 37, 144 44, 146 56 Z"
            fill={`url(#slime-body-${uid})`}
            stroke="rgba(255, 255, 255, 0.62)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Brillo líquido en el arco de la interrogación */}
          <path
            d="M157 14 Q168 12 176 18"
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="176" cy="25" r="2.1" fill="rgba(255, 255, 255, 0.65)" />

          {/* Bolita inferior del signo unida a la cabeza */}
          <circle
            cx="149"
            cy="66"
            r="9"
            fill={`url(#slime-body-${uid})`}
            stroke="rgba(255, 255, 255, 0.62)"
            strokeWidth="2.2"
          />
          <circle cx="146.5" cy="63" r="2.4" fill="rgba(255, 255, 255, 0.72)" />
        </g>
      )}

      {/* Cuerpo gelatinoso principal */}
      <path
        d="M42 134 C38 88, 66 52, 100 52 C134 52, 162 88, 158 134 C155 162, 134 172, 100 172 C66 172, 45 162, 42 134 Z"
        fill={`url(#slime-body-${uid})`}
        stroke="rgba(255, 255, 255, 0.55)"
        strokeWidth="2.5"
      />

      {/* Brillo especular superior */}
      <path
        d="M66 74 Q82 62 102 64"
        stroke="rgba(255, 255, 255, 0.65)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="58" cy="86" r="3.2" fill="rgba(255, 255, 255, 0.55)" />

      {/* Mofletes */}
      <ellipse cx={64 + faceX} cy={126 + faceY} rx="8" ry="4.5" fill="rgba(255, 120, 160, 0.42)" />
      <ellipse cx={136 + faceX} cy={126 + faceY} rx="8" ry="4.5" fill="rgba(255, 120, 160, 0.42)" />

      {/* Ojos según el estado de ánimo */}
      {activeMood === 'thinking' ? (
        <>
          <path
            d={`M${68 + eyeX * 0.5} ${109 + eyeY * 0.5} L${84 + eyeX * 0.5} ${114 + eyeY * 0.5} L${68 + eyeX * 0.5} ${119 + eyeY * 0.5}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M${132 + eyeX * 0.5} ${109 + eyeY * 0.5} L${116 + eyeX * 0.5} ${114 + eyeY * 0.5} L${132 + eyeX * 0.5} ${119 + eyeY * 0.5}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : activeMood === 'sleepy' ? (
        <>
          <path
            d={`M${70 + eyeX * 0.7} ${114 + eyeY * 0.7} Q${78 + eyeX * 0.7} ${120 + eyeY * 0.7} ${86 + eyeX * 0.7} ${114 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d={`M${114 + eyeX * 0.7} ${114 + eyeY * 0.7} Q${122 + eyeX * 0.7} ${120 + eyeY * 0.7} ${130 + eyeX * 0.7} ${114 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      ) : activeMood === 'excited' ? (
        <>
          <path
            d={`M${70 + eyeX * 0.7} ${116 + eyeY * 0.7} L${78 + eyeX * 0.7} ${108 + eyeY * 0.7} L${86 + eyeX * 0.7} ${116 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M${114 + eyeX * 0.7} ${116 + eyeY * 0.7} L${122 + eyeX * 0.7} ${108 + eyeY * 0.7} L${130 + eyeX * 0.7} ${116 + eyeY * 0.7}`}
            stroke="#1e1b2e"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle cx={78 + eyeX} cy={114 + eyeY} r="7.2" fill="#1e1b2e" />
          <circle cx={80.2 + eyeX * 1.18} cy={111.2 + eyeY * 1.18} r="2.5" fill="#ffffff" />
          <circle cx={122 + eyeX} cy={114 + eyeY} r="7.2" fill="#1e1b2e" />
          <circle cx={124.2 + eyeX * 1.18} cy={111.2 + eyeY * 1.18} r="2.5" fill="#ffffff" />
        </>
      )}

      {/* Boquita */}
      {activeMood === 'thinking' ? (
        <path
          d={`M${93 + faceX * 0.8} ${128 + faceY * 0.8} Q${100 + faceX * 0.8} ${124 + faceY * 0.8} ${107 + faceX * 0.8} ${128 + faceY * 0.8}`}
          stroke="#1e1b2e"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />
      ) : activeMood === 'excited' ? (
        <path
          d={`M${92 + faceX * 0.8} ${126 + faceY * 0.8} Q${100 + faceX * 0.8} ${138 + faceY * 0.8} ${108 + faceX * 0.8} ${126 + faceY * 0.8} Z`}
          fill="#1e1b2e"
        />
      ) : activeMood === 'calm' ? (
        <path
          d={`M${94 + faceX * 0.8} ${128 + faceY * 0.8} L${106 + faceX * 0.8} ${128 + faceY * 0.8}`}
          stroke="#1e1b2e"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d={`M${92 + faceX * 0.8} ${126 + faceY * 0.8} Q${100 + faceX * 0.8} ${134 + faceY * 0.8} ${108 + faceX * 0.8} ${126 + faceY * 0.8}`}
          stroke="#1e1b2e"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* Accesorio equipado */}
      {renderSlimeAccessory(accessory, accent)}
    </svg>
  );
}

export default function SlimeMascot({
  palette,
  mood = 'happy',
  message = '',
  size = 192,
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