const STORAGE_KEY = 'marivamood_custom_app_icon_v1';

export const SLIME_COLOR_PRESETS = [
  { id: 'mint', name: 'Verde Menta', hex: '#7bc77a' },
  { id: 'pink', name: 'Rosa Fresa', hex: '#f08ab5' },
  { id: 'lilac', name: 'Lila', hex: '#b39ddb' },
  { id: 'sky', name: 'Azul Cielo', hex: '#76c2f5' },
  { id: 'peach', name: 'Melocotón', hex: '#f4a978' },
  { id: 'lemon', name: 'Amarillo', hex: '#f0d66e' },
  { id: 'cherry', name: 'Cereza', hex: '#eb6e7a' },
  { id: 'midnight', name: 'Oscuro', hex: '#546170' },
];

export const SLIME_BG_PRESETS = [
  { id: 'dark', name: 'Negro suave', hex: '#141414' },
  { id: 'forest', name: 'Bosque', hex: '#112119' },
  { id: 'cream', name: 'Claro', hex: '#f2f6f3' },
  { id: 'match', name: 'A juego', hex: null },
];

export const SLIME_EXTRAS = [
  { id: 'classic', name: 'Clásico' },
  { id: 'crown', name: 'Coronita' },
  { id: 'sparkles', name: 'Brillitos' },
  { id: 'heart', name: 'Corazón' },
];

export const DEFAULT_ICON_CONFIG = {
  color: '#7bc77a',
  bgId: 'dark',
  extra: 'classic',
  appName: 'Mariva Mood',
};

let activeManifestBlobUrl = null;

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex) {
  const clean = String(hex || '#7bc77a').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 123, g: 199, b: 122 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function shiftHex(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const nr = clampByte(r + amount);
  const ng = clampByte(g + amount);
  const nb = clampByte(b + amount);
  return `#${[nr, ng, nb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function resolveBgHex(config) {
  if (config.bgId === 'match') {
    return shiftHex(config.color, -95);
  }
  const found = SLIME_BG_PRESETS.find((b) => b.id === config.bgId);
  return found?.hex || '#141414';
}

export function loadSavedAppIconConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ICON_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      color: /^#[0-9a-fA-F]{6}$/.test(parsed?.color) ? parsed.color : DEFAULT_ICON_CONFIG.color,
      bgId: SLIME_BG_PRESETS.some((b) => b.id === parsed?.bgId)
        ? parsed.bgId
        : DEFAULT_ICON_CONFIG.bgId,
      extra: SLIME_EXTRAS.some((e) => e.id === parsed?.extra)
        ? parsed.extra
        : DEFAULT_ICON_CONFIG.extra,
      appName:
        typeof parsed?.appName === 'string' && parsed.appName.trim()
          ? parsed.appName.trim().slice(0, 24)
          : DEFAULT_ICON_CONFIG.appName,
    };
  } catch {
    return { ...DEFAULT_ICON_CONFIG };
  }
}

export function saveAppIconConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

export function renderSlimeIconDataUrl(config, size = 512, roundedPreview = false) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const s = size / 512;
  ctx.save();
  ctx.scale(s, s);

  const bgHex = resolveBgHex(config);

  if (roundedPreview) {
    ctx.beginPath();
    ctx.roundRect(0, 0, 512, 512, 112);
    ctx.clip();
  }

  // Fondo
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 512);

  // Silueta redondita y gordita del slime
  const drawSlimePath = () => {
    ctx.beginPath();
    ctx.moveTo(256, 114);
    ctx.bezierCurveTo(362, 114, 438, 200, 438, 306);
    ctx.bezierCurveTo(438, 384, 376, 410, 256, 410);
    ctx.bezierCurveTo(136, 410, 74, 384, 74, 306);
    ctx.bezierCurveTo(74, 200, 150, 114, 256, 114);
    ctx.closePath();
  };

  const lightTone = shiftHex(config.color, 58);
  const baseTone = config.color;
  const midDarkTone = shiftHex(config.color, -34);
  const rimDarkTone = shiftHex(config.color, -62);

  const bodyGrad = ctx.createRadialGradient(195, 165, 16, 256, 275, 245);
  bodyGrad.addColorStop(0, lightTone);
  bodyGrad.addColorStop(0.52, baseTone);
  bodyGrad.addColorStop(0.86, midDarkTone);
  bodyGrad.addColorStop(1, rimDarkTone);

  drawSlimePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Sombra suave inferior derecha
  const shadowGrad = ctx.createRadialGradient(375, 395, 10, 355, 375, 185);
  shadowGrad.addColorStop(0, 'rgba(15, 25, 18, 0.42)');
  shadowGrad.addColorStop(1, 'rgba(15, 25, 18, 0)');
  drawSlimePath();
  ctx.fillStyle = shadowGrad;
  ctx.fill();

  // Brillos superiores izquierdos
  ctx.save();
  ctx.translate(176, 186);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 24, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(134, 240, 14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.fill();

  // Mofletes
  const { r, g, b } = hexToRgb(config.color);
  const isPinkish = r > 205 && g < 175;
  ctx.fillStyle = isPinkish ? 'rgba(255, 232, 240, 0.85)' : '#df8c9b';

  ctx.beginPath();
  ctx.ellipse(144, 328, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(368, 328, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ojos
  ctx.fillStyle = '#172218';
  ctx.beginPath();
  ctx.arc(188, 298, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(324, 298, 22, 0, Math.PI * 2);
  ctx.fill();

  // Destellos en los ojos
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(181, 290, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(317, 290, 7, 0, Math.PI * 2);
  ctx.fill();

  // Sonrisa
  ctx.beginPath();
  ctx.moveTo(233, 312);
  ctx.quadraticCurveTo(256, 336, 279, 312);
  ctx.strokeStyle = '#172218';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Extras opcionales
  if (config.extra === 'crown') {
    ctx.save();
    ctx.translate(256, 98);
    ctx.beginPath();
    ctx.moveTo(-42, 16);
    ctx.lineTo(-48, -22);
    ctx.lineTo(-18, 0);
    ctx.lineTo(0, -32);
    ctx.lineTo(18, 0);
    ctx.lineTo(48, -22);
    ctx.lineTo(42, 16);
    ctx.closePath();
    ctx.fillStyle = '#f7cf52';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#b98916';
    ctx.stroke();
    ctx.restore();
  } else if (config.extra === 'sparkles') {
    const drawStar = (cx, cy, radius) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.quadraticCurveTo(0, 0, radius, 0);
      ctx.quadraticCurveTo(0, 0, 0, radius);
      ctx.quadraticCurveTo(0, 0, -radius, 0);
      ctx.quadraticCurveTo(0, 0, 0, -radius);
      ctx.fillStyle = '#ffe57f';
      ctx.fill();
      ctx.restore();
    };
    drawStar(392, 134, 24);
    drawStar(108, 138, 18);
    drawStar(426, 188, 14);
  } else if (config.extra === 'heart') {
    ctx.save();
    ctx.translate(394, 144);
    ctx.rotate((14 * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.bezierCurveTo(-26, -8, -32, -32, -12, -36);
    ctx.bezierCurveTo(-2, -38, 0, -26, 0, -24);
    ctx.bezierCurveTo(0, -26, 2, -38, 12, -36);
    ctx.bezierCurveTo(32, -32, 26, -8, 0, 14);
    ctx.fillStyle = '#ff6b8b';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
}

export function applyCustomAppIcon(config) {
  if (typeof document === 'undefined') return;

  const icon180 = renderSlimeIconDataUrl(config, 180, false);
  const icon192 = renderSlimeIconDataUrl(config, 192, false);
  const icon512 = renderSlimeIconDataUrl(config, 512, false);
  const bgHex = resolveBgHex(config);
  const shortName = (config.appName || 'Mariva Mood').trim().slice(0, 24) || 'Mariva Mood';

  // 1. Actualizar apple-touch-icon (iPhone / iPad) sin tocar el favicon de la web
  let appleLink = document.querySelector('link[rel="apple-touch-icon"]');
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.rel = 'apple-touch-icon';
    document.head.appendChild(appleLink);
  }
  appleLink.href = icon180;

  // 2. Actualizar theme-color
  let themeMeta = document.querySelector('meta[name="theme-color"]');
  if (!themeMeta) {
    themeMeta = document.createElement('meta');
    themeMeta.name = 'theme-color';
    document.head.appendChild(themeMeta);
  }
  themeMeta.content = bgHex;

  // 3. Generar manifest dinámico para instalar la app en Android / PC con el icono elegido
  const manifestObj = {
    name: shortName,
    short_name: shortName,
    start_url: window.location.origin + '/',
    scope: window.location.origin + '/',
    display: 'standalone',
    background_color: bgHex,
    theme_color: bgHex,
    icons: [
      { src: icon192, sizes: '192x192', type: 'image/png' },
      { src: icon512, sizes: '512x512', type: 'image/png' },
      { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };

  if (activeManifestBlobUrl) {
    URL.revokeObjectURL(activeManifestBlobUrl);
  }
  const blob = new Blob([JSON.stringify(manifestObj)], {
    type: 'application/manifest+json',
  });
  activeManifestBlobUrl = URL.createObjectURL(blob);

  let manifestLink = document.querySelector('link[rel="manifest"]');
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    document.head.appendChild(manifestLink);
  }
  manifestLink.href = activeManifestBlobUrl;
}