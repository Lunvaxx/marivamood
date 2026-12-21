import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

const ICON_PREF_KEY = 'marivamood_custom_app_icon_v2';

const SLIME_COLORS = [
  { id: 'mint', label: 'Menta', light: '#a7f3d0', main: '#34d399', dark: '#059669' },
  { id: 'lavender', label: 'Lavanda', light: '#e9d5ff', main: '#c084fc', dark: '#7e22ce' },
  { id: 'berry', label: 'Cereza', light: '#fecdd3', main: '#fb7185', dark: '#be123c' },
  { id: 'sky', label: 'Cielo', light: '#bae6fd', main: '#38bdf8', dark: '#0369a1' },
  { id: 'peach', label: 'Melocotón', light: '#fed7aa', main: '#fb923c', dark: '#c2410c' },
  { id: 'gold', label: 'Miel', light: '#fef08a', main: '#facc15', dark: '#a16207' },
  { id: 'sakura', label: 'Rosa', light: '#fbcfe8', main: '#f472b6', dark: '#be185d' },
  { id: 'obsidian', label: 'Noche', light: '#94a3b8', main: '#334155', dark: '#0f172a' },
];

const BODY_STYLES = [
  { id: 'glossy', label: 'Gelatina' },
  { id: 'split_crimson', label: 'Mitad Negro/Rojo' },
  { id: 'split_pastel', label: 'Mitad Menta/Lila' },
  { id: 'galaxy', label: 'Galaxia Holo' },
];

const BG_THEMES = [
  { id: 'forest', label: 'Bosque', top: '#163026', bottom: '#091410', accent: '#4ade80' },
  { id: 'cosmic', label: 'Cósmico', top: '#271745', bottom: '#0f081f', accent: '#c084fc' },
  { id: 'midnight', label: 'Medianoche', top: '#132442', bottom: '#081021', accent: '#38bdf8' },
  { id: 'sunset', label: 'Atardecer', top: '#451a2b', bottom: '#1c0b14', accent: '#fb7185' },
  { id: 'aurora', label: 'Aurora', top: '#13383a', bottom: '#1c1638', accent: '#2dd4bf' },
  { id: 'cream', label: 'Crema Cozy', top: '#f7efe3', bottom: '#e4d5be', accent: '#15803d' },
];

const BG_EFFECTS = [
  { id: 'stars', label: 'Estrellitas' },
  { id: 'neon_ring', label: 'Aro Neón' },
  { id: 'hearts', label: 'Corazones' },
  { id: 'sparkles', label: 'Destellos' },
  { id: 'none', label: 'Limpio' },
];

const ACCESSORIES = [
  { id: 'sprout', label: 'Brote tierno' },
  { id: 'headphones', label: 'Cascos gamer' },
  { id: 'cat_ears', label: 'Orejitas gato' },
  { id: 'crown', label: 'Corona' },
  { id: 'bow', label: 'Lacito' },
  { id: 'cool_glasses', label: 'Gafas cool' },
  { id: 'wizard_hat', label: 'Gorro mago' },
  { id: 'none', label: 'Sin accesorio' },
];

const EXPRESSIONS = [
  { id: 'happy', label: 'Feliz' },
  { id: 'excited', label: 'Radiante' },
  { id: 'wink', label: 'Guiño' },
  { id: 'love', label: 'Enamorado' },
  { id: 'cat', label: 'Gatito' },
  { id: 'sleepy', label: 'Dormilón' },
];

const PRESETS = [
  {
    id: 'cozy',
    label: 'Cabaña Cozy',
    config: {
      slimeColor: 'mint',
      bodyStyle: 'glossy',
      bgTheme: 'forest',
      bgEffect: 'stars',
      accessory: 'sprout',
      expression: 'happy',
    },
  },
  {
    id: 'gamer',
    label: 'Gamer Neón',
    config: {
      slimeColor: 'lavender',
      bodyStyle: 'galaxy',
      bgTheme: 'midnight',
      bgEffect: 'neon_ring',
      accessory: 'headphones',
      expression: 'wink',
    },
  },
  {
    id: 'dual',
    label: 'Dual Rebel',
    config: {
      slimeColor: 'berry',
      bodyStyle: 'split_crimson',
      bgTheme: 'sunset',
      bgEffect: 'sparkles',
      accessory: 'cat_ears',
      expression: 'cat',
    },
  },
  {
    id: 'kawaii',
    label: 'Kawaii Love',
    config: {
      slimeColor: 'sakura',
      bodyStyle: 'split_pastel',
      bgTheme: 'cosmic',
      bgEffect: 'hearts',
      accessory: 'bow',
      expression: 'love',
    },
  },
];

const DEFAULT_CONFIG = PRESETS[0].config;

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

function buildSlimePath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(114 * s, 326 * s);
  ctx.bezierCurveTo(114 * s, 214 * s, 180 * s, 148 * s, 256 * s, 148 * s);
  ctx.bezierCurveTo(332 * s, 148 * s, 398 * s, 214 * s, 398 * s, 326 * s);
  ctx.bezierCurveTo(398 * s, 380 * s, 342 * s, 402 * s, 256 * s, 402 * s);
  ctx.bezierCurveTo(170 * s, 402 * s, 114 * s, 380 * s, 114 * s, 326 * s);
  ctx.closePath();
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniHeart(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.35);
  ctx.bezierCurveTo(cx - size, cy - size * 0.4, cx - size * 0.5, cy - size, cx, cy - size * 0.35);
  ctx.bezierCurveTo(cx + size * 0.5, cy - size, cx + size, cy - size * 0.4, cx, cy + size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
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
  const isLightBg = bg.id === 'cream';

  // 1. Fondo
  const bgGrad = ctx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, bg.top);
  bgGrad.addColorStop(1, bg.bottom);
  drawRoundedRect(ctx, 0, 0, size, size, 112 * s);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Resplandor ambiental suave detrás del Slime
  const auraGrad = ctx.createRadialGradient(256 * s, 270 * s, 20 * s, 256 * s, 270 * s, 220 * s);
  auraGrad.addColorStop(0, `${bg.accent}44`);
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Efectos de fondo
  if (config.bgEffect === 'neon_ring') {
    ctx.save();
    ctx.strokeStyle = bg.accent;
    ctx.lineWidth = 10 * s;
    ctx.shadowColor = bg.accent;
    ctx.shadowBlur = 22 * s;
    drawRoundedRect(ctx, 26 * s, 26 * s, 460 * s, 460 * s, 92 * s);
    ctx.stroke();
    ctx.restore();
  } else if (config.bgEffect === 'stars') {
    const starColor = isLightBg ? '#d97706' : '#fef08a';
    drawFourPointStar(ctx, 94 * s, 108 * s, 18 * s, 6 * s, starColor);
    drawFourPointStar(ctx, 416 * s, 116 * s, 22 * s, 7 * s, starColor);
    drawFourPointStar(ctx, 84 * s, 360 * s, 14 * s, 5 * s, starColor);
    drawFourPointStar(ctx, 424 * s, 344 * s, 16 * s, 5 * s, starColor);
  } else if (config.bgEffect === 'hearts') {
    drawMiniHeart(ctx, 96 * s, 120 * s, 22 * s, '#fb7185');
    drawMiniHeart(ctx, 416 * s, 130 * s, 26 * s, '#f43f5e');
    drawMiniHeart(ctx, 92 * s, 354 * s, 18 * s, '#fda4af');
    drawMiniHeart(ctx, 418 * s, 352 * s, 20 * s, '#fb7185');
  } else if (config.bgEffect === 'sparkles') {
    ctx.save();
    ctx.fillStyle = isLightBg ? 'rgba(21,128,61,0.35)' : 'rgba(255,255,255,0.55)';
    const dots = [
      [88, 102, 7],
      [130, 74, 4],
      [414, 96, 8],
      [386, 138, 4],
      [82, 348, 6],
      [426, 336, 7],
      [256, 62, 5],
    ];
    dots.forEach(([dx, dy, dr]) => {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, dr * s, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // 3. Sombra bajo el Slime
  ctx.save();
  ctx.fillStyle = isLightBg ? 'rgba(15, 23, 42, 0.18)' : 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(256 * s, 416 * s, 134 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Cuerpo del Slime según acabado
  ctx.save();
  buildSlimePath(ctx, s);
  ctx.clip();

  if (config.bodyStyle === 'split_crimson') {
    // Mitad izquierda negro carbón, mitad derecha rojo intenso
    const leftGrad = ctx.createLinearGradient(114 * s, 148 * s, 256 * s, 402 * s);
    leftGrad.addColorStop(0, '#475569');
    leftGrad.addColorStop(0.45, '#1e293b');
    leftGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(100 * s, 130 * s, 156 * s, 290 * s);

    const rightGrad = ctx.createLinearGradient(256 * s, 148 * s, 398 * s, 402 * s);
    rightGrad.addColorStop(0, '#fda4af');
    rightGrad.addColorStop(0.45, '#e11d48');
    rightGrad.addColorStop(1, '#881337');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(256 * s, 130 * s, 160 * s, 290 * s);
  } else if (config.bodyStyle === 'split_pastel') {
    const leftGrad = ctx.createLinearGradient(114 * s, 148 * s, 256 * s, 402 * s);
    leftGrad.addColorStop(0, '#a7f3d0');
    leftGrad.addColorStop(1, '#10b981');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(100 * s, 130 * s, 156 * s, 290 * s);

    const rightGrad = ctx.createLinearGradient(256 * s, 148 * s, 398 * s, 402 * s);
    rightGrad.addColorStop(0, '#f3e8ff');
    rightGrad.addColorStop(1, '#a855f7');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(256 * s, 130 * s, 160 * s, 290 * s);
  } else if (config.bodyStyle === 'galaxy') {
    const holoGrad = ctx.createLinearGradient(120 * s, 150 * s, 395 * s, 398 * s);
    holoGrad.addColorStop(0, '#38bdf8');
    holoGrad.addColorStop(0.45, '#a855f7');
    holoGrad.addColorStop(0.8, '#ec4899');
    holoGrad.addColorStop(1, '#312e81');
    ctx.fillStyle = holoGrad;
    ctx.fillRect(100 * s, 130 * s, 320 * s, 290 * s);

    drawFourPointStar(ctx, 182 * s, 240 * s, 11 * s, 3 * s, 'rgba(255,255,255,0.85)');
    drawFourPointStar(ctx, 330 * s, 226 * s, 9 * s, 3 * s, 'rgba(255,255,255,0.85)');
    drawFourPointStar(ctx, 256 * s, 360 * s, 10 * s, 3 * s, 'rgba(255,255,255,0.75)');
  } else {
    const slimeGrad = ctx.createRadialGradient(
      210 * s,
      188 * s,
      24 * s,
      256 * s,
      278 * s,
      192 * s
    );
    slimeGrad.addColorStop(0, slime.light);
    slimeGrad.addColorStop(0.55, slime.main);
    slimeGrad.addColorStop(1, slime.dark);
    ctx.fillStyle = slimeGrad;
    ctx.fillRect(100 * s, 130 * s, 320 * s, 290 * s);
  }

  // Brillo superior gelatinoso
  ctx.save();
  ctx.translate(192 * s, 206 * s);
  ctx.rotate((-24 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 38 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Contorno sutil del cuerpo
  buildSlimePath(ctx, s);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 4 * s;
  ctx.stroke();

  // 5. Accesorios
  if (config.accessory === 'sprout') {
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256 * s, 152 * s);
    ctx.quadraticCurveTo(254 * s, 112 * s, 262 * s, 94 * s);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(232 * s, 100 * s, 25 * s, 12 * s, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(282 * s, 100 * s, 25 * s, 12 * s, 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.accessory === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(194 * s, 154 * s);
    ctx.lineTo(208 * s, 94 * s);
    ctx.lineTo(236 * s, 126 * s);
    ctx.lineTo(256 * s, 84 * s);
    ctx.lineTo(276 * s, 126 * s);
    ctx.lineTo(304 * s, 94 * s);
    ctx.lineTo(318 * s, 154 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(256 * s, 134 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.accessory === 'bow') {
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(228 * s, 142 * s, 28 * s, 17 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(284 * s, 142 * s, 28 * s, 17 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath();
    ctx.arc(256 * s, 142 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.accessory === 'headphones') {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 16 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(256 * s, 260 * s, 144 * s, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    drawRoundedRect(ctx, 94 * s, 236 * s, 32 * s, 74 * s, 14 * s);
    ctx.fill();
    drawRoundedRect(ctx, 386 * s, 236 * s, 32 * s, 74 * s, 14 * s);
    ctx.fill();
  } else if (config.accessory === 'cat_ears') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(156 * s, 198 * s);
    ctx.lineTo(172 * s, 114 * s);
    ctx.lineTo(222 * s, 162 * s);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(356 * s, 198 * s);
    ctx.lineTo(340 * s, 114 * s);
    ctx.lineTo(290 * s, 162 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(168 * s, 186 * s);
    ctx.lineTo(177 * s, 134 * s);
    ctx.lineTo(208 * s, 164 * s);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(344 * s, 186 * s);
    ctx.lineTo(335 * s, 134 * s);
    ctx.lineTo(304 * s, 164 * s);
    ctx.closePath();
    ctx.fill();
  } else if (config.accessory === 'wizard_hat') {
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.ellipse(256 * s, 156 * s, 118 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(182 * s, 154 * s);
    ctx.lineTo(266 * s, 58 * s);
    ctx.lineTo(328 * s, 154 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(194 * s, 136 * s, 124 * s, 14 * s);
    drawFourPointStar(ctx, 258 * s, 108 * s, 13 * s, 4 * s, '#fef08a');
  }

  // 6. Mofletes
  ctx.fillStyle = 'rgba(244, 114, 182, 0.52)';
  ctx.beginPath();
  ctx.ellipse(172 * s, 308 * s, 19 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(340 * s, 308 * s, 19 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Ojos y boca (adaptados si el fondo/cuerpo es muy oscuro)
  const darkBody = config.slimeColor === 'obsidian' && config.bodyStyle === 'glossy';
  const faceColor = darkBody ? '#f8fafc' : '#0f172a';
  ctx.strokeStyle = faceColor;
  ctx.fillStyle = faceColor;
  ctx.lineWidth = 10 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (config.expression === 'excited') {
    ctx.beginPath();
    ctx.moveTo(188 * s, 292 * s);
    ctx.lineTo(208 * s, 270 * s);
    ctx.lineTo(228 * s, 292 * s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(284 * s, 292 * s);
    ctx.lineTo(304 * s, 270 * s);
    ctx.lineTo(324 * s, 292 * s);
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
    ctx.moveTo(284 * s, 288 * s);
    ctx.lineTo(304 * s, 272 * s);
    ctx.lineTo(324 * s, 288 * s);
    ctx.stroke();
  } else if (config.expression === 'love') {
    drawMiniHeart(ctx, 208 * s, 290 * s, 24 * s, '#f43f5e');
    drawMiniHeart(ctx, 304 * s, 290 * s, 24 * s, '#f43f5e');
  } else if (config.expression === 'sleepy') {
    ctx.beginPath();
    ctx.arc(208 * s, 282 * s, 16 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(304 * s, 282 * s, 16 * s, 0.15 * Math.PI, 0.85 * Math.PI);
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

  // Gafas cool encima de los ojos si están seleccionadas
  if (config.accessory === 'cool_glasses') {
    ctx.fillStyle = '#090d16';
    drawRoundedRect(ctx, 166 * s, 260 * s, 78 * s, 44 * s, 12 * s);
    ctx.fill();
    drawRoundedRect(ctx, 268 * s, 260 * s, 78 * s, 44 * s, 12 * s);
    ctx.fill();
    ctx.fillRect(240 * s, 272 * s, 32 * s, 10 * s);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(182 * s, 294 * s);
    ctx.lineTo(202 * s, 268 * s);
    ctx.moveTo(284 * s, 294 * s);
    ctx.lineTo(304 * s, 268 * s);
    ctx.stroke();
  }

  // Boca
  ctx.strokeStyle = faceColor;
  ctx.lineWidth = 9 * s;
  if (config.expression === 'cat') {
    ctx.beginPath();
    ctx.moveTo(234 * s, 314 * s);
    ctx.quadraticCurveTo(245 * s, 328 * s, 256 * s, 314 * s);
    ctx.quadraticCurveTo(267 * s, 328 * s, 278 * s, 314 * s);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(238 * s, 314 * s);
    ctx.quadraticCurveTo(256 * s, 332 * s, 274 * s, 314 * s);
    ctx.stroke();
  }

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

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)].id;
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

  function applyAndSave(nextConfig, noticeText) {
    setConfig(nextConfig);
    try {
      localStorage.setItem(ICON_PREF_KEY, JSON.stringify(nextConfig));
    } catch {
      // Ignorar
    }
    applyCustomAppIcon(nextConfig);
    setSavedNotice(noticeText);
  }

  function updateField(field, value) {
    applyAndSave(
      { ...config, [field]: value },
      'Icono guardado y listo para instalar.'
    );
  }

  function handleRandomize() {
    applyAndSave(
      {
        slimeColor: pickRandom(SLIME_COLORS),
        bodyStyle: pickRandom(BODY_STYLES),
        bgTheme: pickRandom(BG_THEMES),
        bgEffect: pickRandom(BG_EFFECTS),
        accessory: pickRandom(ACCESSORIES),
        expression: pickRandom(EXPRESSIONS),
      },
      'Combinación aleatoria aplicada.'
    );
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
        className="liquid-card modal-card icon-studio-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div className="modal-header-info">
            <div className="hero-eyebrow">Estudio de icono PWA</div>
            <h3 className="panel-title">Diseña tu icono e instala la app</h3>
          </div>
          <button
            type="button"
            className="mini-btn modal-close-btn"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <div className="filter-pills">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="chip chip-btn"
              onClick={() =>
                applyAndSave(preset.config, `Estilo «${preset.label}» aplicado.`)
              }
            >
              ✦ {preset.label}
            </button>
          ))}
          <button
            type="button"
            className="chip chip-btn"
            onClick={handleRandomize}
          >
            🎲 Aleatorio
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
              <span className="field-label">Acabado del Slime</span>
              <div className="filter-pills">
                {BODY_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`chip chip-btn ${config.bodyStyle === st.id ? 'is-active' : ''}`}
                    onClick={() => updateField('bodyStyle', st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {config.bodyStyle === 'glossy' && (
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
            )}

            <div className="field-group">
              <span className="field-label">Fondo y efectos</span>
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
              <div className="filter-pills">
                {BG_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    className={`chip chip-btn ${config.bgEffect === ef.id ? 'is-active' : ''}`}
                    onClick={() => updateField('bgEffect', ef.id)}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Accesorio</span>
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
            </div>

            <div className="field-group">
              <span className="field-label">Expresión</span>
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
              Se instalará en tu dispositivo con el icono personalizado que acabas de diseñar.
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