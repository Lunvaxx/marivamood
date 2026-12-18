const STARS = [
  { left: '7%', top: '12%', size: 2, dur: '3.6s', delay: '0.2s' },
  { left: '15%', top: '24%', size: 3, dur: '4.5s', delay: '1.1s' },
  { left: '22%', top: '9%', size: 2, dur: '3.2s', delay: '0.6s' },
  { left: '31%', top: '18%', size: 2.5, dur: '5.1s', delay: '1.9s' },
  { left: '39%', top: '7%', size: 2, dur: '4.2s', delay: '0.4s' },
  { left: '47%', top: '22%', size: 3, dur: '4.8s', delay: '2.1s' },
  { left: '54%', top: '11%', size: 2, dur: '3.8s', delay: '0.9s' },
  { left: '63%', top: '16%', size: 2.5, dur: '4.7s', delay: '1.5s' },
  { left: '71%', top: '8%', size: 2, dur: '3.5s', delay: '0.3s' },
  { left: '79%', top: '26%', size: 3, dur: '5.2s', delay: '2.4s' },
  { left: '86%', top: '14%', size: 2, dur: '4.1s', delay: '0.8s' },
  { left: '92%', top: '28%', size: 2.5, dur: '4.9s', delay: '1.7s' },
  { left: '11%', top: '38%', size: 2, dur: '4.3s', delay: '1.3s' },
  { left: '27%', top: '34%', size: 2, dur: '3.9s', delay: '2.2s' },
  { left: '59%', top: '32%', size: 2, dur: '4.6s', delay: '0.5s' },
  { left: '75%', top: '38%', size: 2.5, dur: '3.7s', delay: '1.8s' },
];

const SHOOTING_STARS = [
  { sx: '36%', sy: '14%', sdur: '9.5s', sdelay: '1.2s' },
  { sx: '68%', sy: '10%', sdur: '12s', sdelay: '4.8s' },
  { sx: '88%', sy: '22%', sdur: '14.5s', sdelay: '8.3s' },
];

const CLOUDS = [
  { top: '15%', width: 120, dur: '62s', delay: '-8s' },
  { top: '27%', width: 152, dur: '78s', delay: '-34s' },
  { top: '38%', width: 96, dur: '54s', delay: '-20s' },
];

const DAY_MOTES = [
  { left: '18%', top: '42%', size: 5, dur: '7.5s', delay: '0s' },
  { left: '42%', top: '34%', size: 4, dur: '9.2s', delay: '1.4s' },
  { left: '66%', top: '46%', size: 6, dur: '8.1s', delay: '2.3s' },
  { left: '82%', top: '36%', size: 4, dur: '6.8s', delay: '0.9s' },
  { left: '29%', top: '52%', size: 5, dur: '8.8s', delay: '3.1s' },
];

const EMBERS = [
  { cx: 882, cy: 325, r: 2.6, ex: '-12px', dur: '2.5s', delay: '0s' },
  { cx: 892, cy: 322, r: 2.2, ex: '10px', dur: '3.1s', delay: '0.6s' },
  { cx: 887, cy: 320, r: 2.0, ex: '6px', dur: '2.2s', delay: '1.2s' },
  { cx: 896, cy: 326, r: 2.4, ex: '-8px', dur: '2.8s', delay: '1.8s' },
  { cx: 885, cy: 324, r: 1.8, ex: '16px', dur: '3.3s', delay: '2.2s' },
];

export default function CabinScene() {
  return (
    <div className="cabin-scene" aria-hidden="true">
      <div className="sky-layer sky-night">
        {STARS.map((s, idx) => (
          <span
            key={idx}
            className="star"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              '--twinkle-dur': s.dur,
              '--twinkle-delay': s.delay,
            }}
          />
        ))}

        {SHOOTING_STARS.map((st, idx) => (
          <span
            key={idx}
            className="shooting-star"
            style={{
              '--sx': st.sx,
              '--sy': st.sy,
              '--sdur': st.sdur,
              '--sdelay': st.sdelay,
            }}
          />
        ))}

        <div className="moon-wrap">
          <svg viewBox="0 0 80 80" width="72" height="72">
            <path
              d="M52 12 A28 28 0 1 0 68 52 A22 22 0 1 1 52 12 Z"
              fill="#FFF6D6"
            />
          </svg>
        </div>
      </div>

      <div className="sky-layer sky-day">
        <div className="sun-wrap" />
        {CLOUDS.map((c, idx) => (
          <span
            key={idx}
            className="cloud"
            style={{
              top: c.top,
              width: `${c.width}px`,
              '--cdur': c.dur,
              '--cdelay': c.delay,
            }}
          />
        ))}
        {DAY_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="day-mote"
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              '--mdur': m.dur,
              '--mdelay': m.delay,
            }}
          />
        ))}
      </div>

      <svg
        className="landscape-svg"
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMax slice"
      >
        <defs>
          <radialGradient id="fireHaloGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFB04D" stopOpacity="0.62" />
            <stop offset="65%" stopColor="#FF7A29" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#FF7A29" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="winHaloGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFD275" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFD275" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path
          className="hill-far"
          d="M0 290 Q240 205 520 265 T1040 250 T1440 275 L1440 420 L0 420 Z"
        />
        <path
          className="hill-mid"
          d="M0 325 Q300 255 620 302 T1180 288 T1440 315 L1440 420 L0 420 Z"
        />

        <g className="tree">
          <polygon points="118,332 146,238 174,332" />
          <polygon points="154,334 176,262 198,334" />
          <polygon points="212,336 232,276 252,336" />
          <polygon points="1142,334 1166,262 1190,334" />
          <polygon points="1196,336 1226,238 1256,336" />
          <polygon points="1262,334 1286,258 1310,334" />
          <polygon points="1312,338 1336,274 1360,338" />
        </g>

        <g transform="translate(650, 212)">
          <circle className="smoke-puff" cx="102" cy="14" r="9" />
          <circle className="smoke-puff puff-2" cx="106" cy="10" r="11" />
          <circle className="smoke-puff puff-3" cx="100" cy="8" r="12" />
          <rect className="cabin-trim" x="92" y="16" width="20" height="40" rx="3" />
          <rect className="cabin-wall" x="24" y="64" width="114" height="72" rx="6" />
          <ellipse className="window-halo" cx="56" cy="96" rx="44" ry="30" fill="url(#winHaloGrad)" />
          <polygon className="cabin-roof" points="8,70 81,20 154,70" />
          <path
            d="M8 70 L81 20 L154 70"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect className="cabin-window" x="42" y="84" width="28" height="26" rx="5" />
          <line x1="56" y1="84" x2="56" y2="110" stroke="rgba(64,46,38,0.45)" strokeWidth="2.2" />
          <line x1="42" y1="97" x2="70" y2="97" stroke="rgba(64,46,38,0.45)" strokeWidth="2.2" />
          <circle className="cabin-window" cx="81" cy="52" r="8" />
          <rect className="cabin-trim" x="92" y="92" width="26" height="44" rx="10" />
          <circle cx="111" cy="115" r="2.2" fill="#FFE0A3" />
        </g>

        <path
          className="hill-near"
          d="M0 360 Q360 324 720 344 T1440 348 L1440 420 L0 420 Z"
        />

        <g>
          <ellipse
            className="fire-glow"
            cx="890"
            cy="336"
            rx="78"
            ry="32"
            fill="url(#fireHaloGrad)"
          />
          <line x1="874" y1="340" x2="906" y2="332" stroke="#4D3326" strokeWidth="6" strokeLinecap="round" />
          <line x1="874" y1="332" x2="906" y2="340" stroke="#3D271D" strokeWidth="6" strokeLinecap="round" />
          <circle cx="872" cy="343" r="5" fill="#465251" />
          <circle cx="884" cy="346" r="5.5" fill="#3A4443" />
          <circle cx="897" cy="346" r="5.5" fill="#4A5756" />
          <circle cx="908" cy="343" r="5" fill="#3D4847" />

          <g className="campfire-flames">
            <path
              className="flame-outer"
              d="M890 302 C902 316 908 326 902 337 C897 342 883 342 878 337 C872 326 878 316 890 302 Z"
              fill="#FF7B29"
            />
            <path
              className="flame-inner"
              d="M890 314 C897 323 900 330 896 336 C893 339 887 339 884 336 C880 330 883 323 890 314 Z"
              fill="#FFD36B"
            />
          </g>

          {EMBERS.map((e, idx) => (
            <circle
              key={idx}
              className="ember"
              cx={e.cx}
              cy={e.cy}
              r={e.r}
              style={{
                '--ex': e.ex,
                '--edur': e.dur,
                '--edelay': e.delay,
              }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}