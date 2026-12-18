import { useEffect, useId, useRef, useState } from 'react';

const SPARKLE_OFFSETS = [
  { x: '-50px', y: '-32px' },
  { x: '52px', y: '-36px' },
  { x: '-18px', y: '-58px' },
  { x: '24px', y: '-54px' },
  { x: '0px', y: '-68px' },
];

const SLIME_PATH =
  'M 130 32 C 187 32 226 74 226 134 C 226 162 208 168 130 168 C 52 168 34 162 34 134 C 34 74 73 32 130 32 Z';

export default function SlimeMascot({
  palette,
  mood = 'happy',
  message,
  size = 196,
  onInteract,
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `slime-grad-${uid}`;
  const rimId = `slime-rim-${uid}`;
  const clipId = `slime-clip-${uid}`;
  const [squish, setSquish] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function triggerBounce() {
    setSquish(false);
    setBurstKey((prev) => prev + 1);
    requestAnimationFrame(() => setSquish(true));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSquish(false), 580);
  }

  function handleClick() {
    triggerBounce();
    if (onInteract) onInteract();
  }

  return (
    <div className="slime-stage">
      <button
        type="button"
        className="slime-button"
        onClick={handleClick}
        aria-label="Interactuar con el Slime de Mariva Mood"
      >
        {burstKey > 0 &&
          SPARKLE_OFFSETS.map((sp, idx) => (
            <span
              key={`${burstKey}-${idx}`}
              className="slime-sparkle"
              style={{ '--px': sp.x, '--py': sp.y }}
            />
          ))}

        <div className={`slime-svg-wrap ${squish ? 'is-squishing' : ''}`}>
          <svg
            width={size}
            height={size * 0.79}
            viewBox="0 0 260 206"
            role="img"
            aria-label={`Slime color ${palette.name}`}
          >
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <stop offset="22%" stopColor={palette.slimeLight} />
                <stop offset="72%" stopColor={palette.slimeMain} />
                <stop offset="100%" stopColor={palette.slimeLight} />
              </linearGradient>
              <radialGradient id={rimId} cx="50%" cy="46%" r="58%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="76%" stopColor="#FFFFFF" stopOpacity="0.04" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.46" />
              </radialGradient>
              <clipPath id={clipId}>
                <path d={SLIME_PATH} />
              </clipPath>
            </defs>

            <ellipse
              cx="130"
              cy="170"
              rx="112"
              ry="16"
              fill={palette.slimeMain}
              opacity="0.32"
            />
            <ellipse cx="130" cy="171" rx="86" ry="10" fill="rgba(0,0,0,0.28)" />

            <path d={SLIME_PATH} fill={`url(#${gradId})`} />

            <g clipPath={`url(#${clipId})`}>
              <ellipse
                cx="140"
                cy="133"
                rx="60"
                ry="30"
                fill={palette.slimeDark}
                opacity="0.16"
              />
              <ellipse
                cx="145"
                cy="100"
                rx="26"
                ry="12"
                fill={palette.slimeDark}
                opacity="0.12"
              />
              <ellipse
                cx="130"
                cy="155"
                rx="70"
                ry="11"
                fill="rgba(255,255,255,0.34)"
              />
              <ellipse
                cx="130"
                cy="161"
                rx="54"
                ry="4.5"
                fill="rgba(255,255,255,0.42)"
              />
              <path d={SLIME_PATH} fill={`url(#${rimId})`} />
            </g>

            <path
              d={SLIME_PATH}
              fill="none"
              stroke={palette.slimeDark}
              strokeWidth="3.2"
              strokeOpacity="0.82"
              strokeLinejoin="round"
            />

            <ellipse
              cx="177"
              cy="74"
              rx="19"
              ry="8.5"
              transform="rotate(38 177 74)"
              fill="rgba(255,255,255,0.88)"
            />
            <ellipse
              cx="76"
              cy="76"
              rx="8.8"
              ry="5.3"
              transform="rotate(-36 76 76)"
              fill="rgba(255,255,255,0.84)"
            />

            <ellipse cx="76.5" cy="127" rx="16.5" ry="10" fill={palette.slimeBlush} opacity="0.72" />
            <ellipse cx="183.5" cy="127" rx="16.5" ry="10" fill={palette.slimeBlush} opacity="0.72" />

            {mood === 'happy' ? (
              <g fill="none" stroke="#182636" strokeLinecap="round" opacity="0.9">
                <path d="M149 110 Q169 98 186 109" strokeWidth="3.8" />
                <path d="M151 113 Q161 110 169 113" strokeWidth="2.3" />
                <path d="M154 105 Q162 100 171 101" strokeWidth="2.1" />
                <path d="M111 110 Q91 98 74 109" strokeWidth="3.8" />
                <path d="M109 113 Q99 110 91 113" strokeWidth="2.3" />
                <path d="M106 105 Q98 100 89 101" strokeWidth="2.1" />
              </g>
            ) : mood === 'sleepy' ? (
              <g>
                <g fill="none" stroke="#182636" strokeWidth="4" strokeLinecap="round" opacity="0.88">
                  <path d="M83 114 Q94 122 105 114" />
                  <path d="M155 114 Q166 122 177 114" />
                </g>
                <circle cx="130" cy="131" r="3.6" fill="#182636" opacity="0.82" />
              </g>
            ) : mood === 'excited' ? (
              <g>
                <circle cx="94" cy="111" r="10.5" fill="#182636" />
                <circle cx="166" cy="111" r="10.5" fill="#182636" />
                <circle cx="90" cy="107" r="3.8" fill="#FFFFFF" />
                <circle cx="162" cy="107" r="3.8" fill="#FFFFFF" />
                <circle cx="98" cy="114" r="1.8" fill="#FFFFFF" />
                <circle cx="170" cy="114" r="1.8" fill="#FFFFFF" />
                <path d="M120 127 Q130 140 140 127 Z" fill="#182636" />
              </g>
            ) : (
              <g>
                <g className="slime-eye-lid">
                  <circle cx="94" cy="112" r="9.5" fill="#182636" />
                  <circle cx="166" cy="112" r="9.5" fill="#182636" />
                  <circle cx="90.5" cy="108.5" r="3.3" fill="#FFFFFF" />
                  <circle cx="162.5" cy="108.5" r="3.3" fill="#FFFFFF" />
                </g>
                <path
                  d="M121 128 Q130 136 139 128"
                  fill="none"
                  stroke="#182636"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </g>
            )}
          </svg>
        </div>
      </button>

      {message && <div className="slime-bubble">{message}</div>}
      <span className="slime-hint">Toca el Slime para saludarlo</span>
    </div>
  );
}