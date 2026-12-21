import zlib from 'node:zlib';

const SLIME_COLORS = {
  mint: { light: [167, 243, 208], main: [52, 211, 153], dark: [5, 150, 105] },
  sage: { light: [187, 247, 208], main: [134, 239, 172], dark: [22, 163, 74] },
  aqua: { light: [153, 246, 228], main: [45, 212, 191], dark: [15, 118, 110] },
  sky: { light: [186, 230, 253], main: [56, 189, 248], dark: [3, 105, 161] },
  indigo: { light: [199, 210, 254], main: [129, 140, 248], dark: [67, 56, 202] },
  lavender: { light: [233, 213, 255], main: [192, 132, 252], dark: [126, 34, 206] },
  berry: { light: [251, 207, 232], main: [244, 114, 182], dark: [190, 24, 93] },
  cherry: { light: [254, 205, 211], main: [251, 113, 133], dark: [190, 18, 60] },
  coral: { light: [254, 215, 170], main: [253, 164, 175], dark: [225, 29, 72] },
  peach: { light: [254, 215, 170], main: [251, 146, 60], dark: [194, 65, 12] },
  honey: { light: [254, 240, 138], main: [250, 204, 21], dark: [161, 98, 7] },
  pearl: { light: [248, 250, 252], main: [203, 213, 225], dark: [100, 116, 139] },
};

const BG_THEMES = {
  forest: { top: [22, 48, 38], bottom: [9, 20, 16], accent: [74, 222, 128] },
  cosmic: { top: [39, 23, 69], bottom: [15, 8, 31], accent: [192, 132, 252] },
  midnight: { top: [19, 36, 66], bottom: [8, 16, 33], accent: [56, 189, 248] },
  sunset: { top: [69, 26, 43], bottom: [28, 11, 20], accent: [251, 113, 133] },
  aurora: { top: [19, 56, 58], bottom: [28, 22, 56], accent: [45, 212, 191] },
  obsidian: { top: [24, 24, 30], bottom: [9, 9, 13], accent: [244, 63, 94] },
  cream: { top: [247, 239, 227], bottom: [228, 213, 190], accent: [21, 128, 61] },
};

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function mixRgb(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function roundedRectSdf(px, py, x, y, w, h, r) {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const qx = Math.abs(px - cx) - (w * 0.5 - r);
  const qy = Math.abs(py - cy) - (h * 0.5 - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function slimeSignedDist(px, py, s) {
  const cx = 256 * s;
  const topY = 148 * s;
  const midY = 326 * s;
  const botY = 402 * s;
  const maxHalfW = 142 * s;

  if (py < topY) {
    return Math.hypot(px - cx, py - topY);
  }
  if (py > botY) {
    return Math.hypot(px - cx, py - botY);
  }

  let halfW = 0;
  if (py <= midY) {
    const t = Math.max(0, Math.min(1, (py - topY) / (midY - topY)));
    halfW = maxHalfW * Math.pow(Math.sin(t * Math.PI * 0.5), 0.78);
  } else {
    const t = Math.max(0, Math.min(1, (py - midY) / (botY - midY)));
    halfW = maxHalfW * Math.sqrt(Math.max(0, 1 - t * t));
  }

  return Math.abs(px - cx) - halfW;
}

function fourPointStarAlpha(px, py, cx, cy, outerR, innerR) {
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  if (dx > outerR || dy > outerR) return 0;
  const d = (dx / outerR) * (innerR / outerR) + (dy / outerR);
  const d2 = (dy / outerR) * (innerR / outerR) + (dx / outerR);
  const val = Math.min(d, d2);
  if (val <= innerR / outerR) return 1;
  return Math.max(0, Math.min(1, 1 - (val - innerR / outerR) * 8));
}

function heartAlpha(px, py, cx, cy, size) {
  const x = (px - cx) / size;
  const y = -(py - cy) / size + 0.12;
  const a = x * x + y * y - 0.55;
  const val = a * a * a - x * x * y * y * y;
  if (val <= 0) return 1;
  if (val < 0.08) return 1 - val / 0.08;
  return 0;
}

function renderPngBuffer(size, config) {
  const rgba = new Uint8Array(size * size * 4);
  const s = size / 512;
  const slime = SLIME_COLORS[config.color] || SLIME_COLORS.mint;
  const bg = BG_THEMES[config.bg] || BG_THEMES.forest;
  const isLightBg = config.bg === 'cream';

  function blend(idx, r, g, b, a) {
    if (a <= 0) return;
    const alpha = Math.min(1, a);
    const inv = 1 - alpha;
    rgba[idx] = Math.round(r * alpha + rgba[idx] * inv);
    rgba[idx + 1] = Math.round(g * alpha + rgba[idx + 1] * inv);
    rgba[idx + 2] = Math.round(b * alpha + rgba[idx + 2] * inv);
    rgba[idx + 3] = Math.round(Math.min(255, rgba[idx + 3] + alpha * (255 - rgba[idx + 3])));
  }

  for (let y = 0; y < size; y += 1) {
    const py = y + 0.5;
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const idx = (y * size + x) * 4;

      // 1. Fondo redondeado
      const bgDist = roundedRectSdf(px, py, 0, 0, size, size, 112 * s);
      if (bgDist > 1.2) continue;
      const bgAlpha = bgDist <= -0.6 ? 1 : Math.max(0, Math.min(1, 0.5 - bgDist));

      const gradT = (px + py) / (2 * size);
      const baseBg = mixRgb(bg.top, bg.bottom, gradT);
      const auraDist = Math.hypot(px - 256 * s, py - 270 * s);
      const auraT = Math.max(0, 1 - auraDist / (230 * s)) * 0.28;
      const finalBg = mixRgb(baseBg, bg.accent, auraT);
      blend(idx, finalBg[0], finalBg[1], finalBg[2], bgAlpha);

      // 2. Efectos de fondo
      if (config.effect === 'neon_ring') {
        const ringDist = Math.abs(roundedRectSdf(px, py, 26 * s, 26 * s, 460 * s, 460 * s, 92 * s));
        if (ringDist < 14 * s) {
          const glow = Math.pow(1 - ringDist / (14 * s), 1.8) * 0.9;
          blend(idx, bg.accent[0], bg.accent[1], bg.accent[2], glow * bgAlpha);
        }
      } else if (config.effect === 'stars') {
        const starCol = isLightBg ? [217, 119, 6] : [254, 240, 138];
        const st =
          fourPointStarAlpha(px, py, 94 * s, 108 * s, 19 * s, 6 * s) +
          fourPointStarAlpha(px, py, 416 * s, 116 * s, 23 * s, 7 * s) +
          fourPointStarAlpha(px, py, 84 * s, 360 * s, 15 * s, 5 * s) +
          fourPointStarAlpha(px, py, 424 * s, 344 * s, 17 * s, 5 * s);
        if (st > 0) blend(idx, starCol[0], starCol[1], starCol[2], st * bgAlpha);
      } else if (config.effect === 'hearts') {
        const ht =
          heartAlpha(px, py, 96 * s, 120 * s, 26 * s) +
          heartAlpha(px, py, 416 * s, 130 * s, 30 * s) +
          heartAlpha(px, py, 92 * s, 354 * s, 22 * s) +
          heartAlpha(px, py, 418 * s, 352 * s, 24 * s);
        if (ht > 0) blend(idx, 251, 113, 133, ht * bgAlpha);
      } else if (config.effect === 'sparkles') {
        const dots = [
          [88, 102, 7],
          [130, 74, 4.5],
          [414, 96, 8],
          [386, 138, 4.5],
          [82, 348, 6.5],
          [426, 336, 7],
          [256, 62, 5.5],
        ];
        for (const [dx, dy, dr] of dots) {
          const dd = Math.hypot(px - dx * s, py - dy * s);
          if (dd <= dr * s + 1) {
            const a = Math.max(0, Math.min(1, dr * s + 0.5 - dd)) * 0.65;
            if (isLightBg) blend(idx, 21, 128, 61, a);
            else blend(idx, 255, 255, 255, a);
          }
        }
      }

      // 3. Sombra bajo el Slime
      const shNorm = Math.hypot((px - 256 * s) / (134 * s), (py - 416 * s) / (20 * s));
      if (shNorm <= 1.08) {
        const shAlpha = Math.max(0, Math.min(1, (1.08 - shNorm) * 8)) * (isLightBg ? 0.2 : 0.44);
        blend(idx, 8, 12, 20, shAlpha);
      }

      // 4. Accesorios traseros (orejas de gato / gorro mago)
      if (config.acc === 'cat_ears') {
        const inLeft = pointInTriangle(px, py, 156 * s, 198 * s, 172 * s, 114 * s, 222 * s, 162 * s);
        const inRight = pointInTriangle(px, py, 356 * s, 198 * s, 340 * s, 114 * s, 290 * s, 162 * s);
        if (inLeft || inRight) {
          blend(idx, 30, 41, 59, 1);
          const inLeftInner = pointInTriangle(px, py, 168 * s, 186 * s, 177 * s, 134 * s, 208 * s, 164 * s);
          const inRightInner = pointInTriangle(px, py, 344 * s, 186 * s, 335 * s, 134 * s, 304 * s, 164 * s);
          if (inLeftInner || inRightInner) {
            blend(idx, 251, 113, 133, 1);
          }
        }
      } else if (config.acc === 'wizard_hat') {
        const brimNorm = Math.hypot((px - 256 * s) / (118 * s), (py - 156 * s) / (22 * s));
        const inCone = pointInTriangle(px, py, 182 * s, 154 * s, 266 * s, 58 * s, 328 * s, 154 * s);
        if (brimNorm <= 1 || inCone) {
          blend(idx, 76, 29, 149, 1);
          if (inCone && py >= 136 * s && py <= 150 * s) {
            blend(idx, 250, 204, 21, 1);
          }
          const hatStar = fourPointStarAlpha(px, py, 258 * s, 108 * s, 13 * s, 4 * s);
          if (hatStar > 0) blend(idx, 254, 240, 138, hatStar);
        }
      } else if (config.acc === 'crown') {
        const c1 = pointInTriangle(px, py, 194 * s, 154 * s, 208 * s, 94 * s, 242 * s, 154 * s);
        const c2 = pointInTriangle(px, py, 224 * s, 154 * s, 256 * s, 84 * s, 288 * s, 154 * s);
        const c3 = pointInTriangle(px, py, 270 * s, 154 * s, 304 * s, 94 * s, 318 * s, 154 * s);
        if (c1 || c2 || c3) {
          blend(idx, 250, 204, 21, 1);
          if (Math.hypot(px - 256 * s, py - 134 * s) <= 7 * s) {
            blend(idx, 244, 63, 94, 1);
          }
        }
      } else if (config.acc === 'sprout') {
        const stemDist = distToSegment(px, py, 256 * s, 154 * s, 258 * s, 96 * s);
        if (stemDist <= 5.5 * s) blend(idx, 21, 128, 61, 1);
        const leaf1 = Math.hypot((px - 234 * s) / (24 * s), (py - 102 * s) / (12 * s));
        const leaf2 = Math.hypot((px - 280 * s) / (24 * s), (py - 102 * s) / (12 * s));
        if (leaf1 <= 1 || leaf2 <= 1) blend(idx, 74, 222, 128, 1);
      } else if (config.acc === 'bow') {
        const b1 = Math.hypot((px - 228 * s) / (28 * s), (py - 142 * s) / (17 * s));
        const b2 = Math.hypot((px - 284 * s) / (28 * s), (py - 142 * s) / (17 * s));
        if (b1 <= 1 || b2 <= 1) blend(idx, 244, 63, 94, 1);
        if (Math.hypot(px - 256 * s, py - 142 * s) <= 12 * s) blend(idx, 255, 228, 230, 1);
      }

      // 5. Cuerpo del Slime
      const bodyDist = slimeSignedDist(px, py, s);
      if (bodyDist <= 1.2) {
        const bodyAlpha = bodyDist <= -0.6 ? 1 : Math.max(0, Math.min(1, 0.5 - bodyDist));
        let bodyRgb;

        if (config.style === 'split_crimson') {
          if (px < 256 * s) {
            const t = (py - 148 * s) / (254 * s);
            bodyRgb = mixRgb([71, 85, 105], [15, 23, 42], t);
          } else {
            const t = (py - 148 * s) / (254 * s);
            bodyRgb = mixRgb([251, 113, 133], [159, 18, 57], t);
          }
        } else if (config.style === 'split_pastel') {
          const t = (py - 148 * s) / (254 * s);
          bodyRgb =
            px < 256 * s
              ? mixRgb([167, 243, 208], [16, 185, 129], t)
              : mixRgb([243, 232, 255], [168, 85, 247], t);
        } else if (config.style === 'galaxy') {
          const t = ((px - 114 * s) + (py - 148 * s)) / (538 * s);
          bodyRgb =
            t < 0.5
              ? mixRgb([56, 189, 248], [168, 85, 247], t * 2)
              : mixRgb([168, 85, 247], [236, 72, 153], (t - 0.5) * 2);
        } else {
          const rad = Math.hypot(px - 214 * s, py - 196 * s) / (196 * s);
          bodyRgb =
            rad < 0.55
              ? mixRgb(slime.light, slime.main, rad / 0.55)
              : mixRgb(slime.main, slime.dark, (rad - 0.55) / 0.45);
        }

        blend(idx, bodyRgb[0], bodyRgb[1], bodyRgb[2], bodyAlpha);

        // Estrellitas dentro si es Galaxia
        if (config.style === 'galaxy') {
          const gStars =
            fourPointStarAlpha(px, py, 182 * s, 240 * s, 11 * s, 3 * s) +
            fourPointStarAlpha(px, py, 330 * s, 226 * s, 9 * s, 3 * s) +
            fourPointStarAlpha(px, py, 256 * s, 360 * s, 10 * s, 3 * s);
          if (gStars > 0) blend(idx, 255, 255, 255, gStars * 0.85 * bodyAlpha);
        }

        // Brillo gelatinoso superior
        const angle = (24 * Math.PI) / 180;
        const dx = px - 192 * s;
        const dy = py - 206 * s;
        const rx = dx * Math.cos(angle) - dy * Math.sin(angle);
        const ry = dx * Math.sin(angle) + dy * Math.cos(angle);
        const shineNorm = Math.hypot(rx / (38 * s), ry / (16 * s));
        if (shineNorm <= 1.05) {
          const shA = Math.max(0, Math.min(1, (1.05 - shineNorm) * 6)) * 0.44;
          blend(idx, 255, 255, 255, shA * bodyAlpha);
        }

        // Borde luminoso sutil
        if (bodyDist > -4.5 * s) {
          blend(idx, 255, 255, 255, 0.24 * bodyAlpha);
        }
      }

      // 6. Cascos gamer por encima
      if (config.acc === 'headphones') {
        const bandDist = Math.abs(Math.hypot(px - 256 * s, py - 260 * s) - 144 * s);
        if (py < 268 * s && bandDist <= 8.5 * s) {
          blend(idx, 30, 41, 59, 1);
        }
        const leftCup = roundedRectSdf(px, py, 94 * s, 236 * s, 32 * s, 74 * s, 14 * s);
        const rightCup = roundedRectSdf(px, py, 386 * s, 236 * s, 32 * s, 74 * s, 14 * s);
        if (leftCup <= 0.6 || rightCup <= 0.6) {
          blend(idx, 56, 189, 248, 1);
        }
      }

      // 7. Mofletes
      const cheekL = Math.hypot((px - 172 * s) / (19 * s), (py - 308 * s) / (11 * s));
      const cheekR = Math.hypot((px - 340 * s) / (19 * s), (py - 308 * s) / (11 * s));
      if (cheekL <= 1 || cheekR <= 1) {
        blend(idx, 244, 114, 182, 0.5);
      }

      // 8. Ojos y expresión
      const faceCol = [15, 23, 42];
      if (config.exp === 'excited') {
        const e1 = Math.min(
          distToSegment(px, py, 188 * s, 292 * s, 208 * s, 270 * s),
          distToSegment(px, py, 208 * s, 270 * s, 228 * s, 292 * s)
        );
        const e2 = Math.min(
          distToSegment(px, py, 284 * s, 292 * s, 304 * s, 270 * s),
          distToSegment(px, py, 304 * s, 270 * s, 324 * s, 292 * s)
        );
        if (Math.min(e1, e2) <= 5.5 * s) blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
      } else if (config.exp === 'wink') {
        const dLeft = Math.hypot(px - 208 * s, py - 284 * s);
        if (dLeft <= 17.5 * s) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
          if (Math.hypot(px - 203 * s, py - 278 * s) <= 6 * s) blend(idx, 255, 255, 255, 1);
        }
        const eRight = Math.min(
          distToSegment(px, py, 284 * s, 288 * s, 304 * s, 272 * s),
          distToSegment(px, py, 304 * s, 272 * s, 324 * s, 288 * s)
        );
        if (eRight <= 5.5 * s) blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
      } else if (config.exp === 'love') {
        const h1 = heartAlpha(px, py, 208 * s, 288 * s, 24 * s);
        const h2 = heartAlpha(px, py, 304 * s, 288 * s, 24 * s);
        if (h1 > 0 || h2 > 0) blend(idx, 244, 63, 94, Math.max(h1, h2));
      } else if (config.exp === 'sleepy') {
        const s1 = distToSegment(px, py, 192 * s, 284 * s, 224 * s, 284 * s);
        const s2 = distToSegment(px, py, 288 * s, 284 * s, 320 * s, 284 * s);
        if (Math.min(s1, s2) <= 5.5 * s) blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
      } else {
        const dLeft = Math.hypot(px - 208 * s, py - 284 * s);
        const dRight = Math.hypot(px - 304 * s, py - 284 * s);
        if (dLeft <= 17.5 * s || dRight <= 17.5 * s) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
          if (
            Math.hypot(px - 203 * s, py - 278 * s) <= 6 * s ||
            Math.hypot(px - 299 * s, py - 278 * s) <= 6 * s
          ) {
            blend(idx, 255, 255, 255, 1);
          }
        }
      }

      // Gafas cool sobre los ojos
      if (config.acc === 'cool_glasses') {
        const gL = roundedRectSdf(px, py, 166 * s, 260 * s, 78 * s, 44 * s, 12 * s);
        const gR = roundedRectSdf(px, py, 268 * s, 260 * s, 78 * s, 44 * s, 12 * s);
        const bridge = px >= 240 * s && px <= 272 * s && py >= 272 * s && py <= 282 * s;
        if (gL <= 0.5 || gR <= 0.5 || bridge) {
          blend(idx, 9, 13, 22, 1);
          const ref1 = distToSegment(px, py, 182 * s, 294 * s, 202 * s, 268 * s);
          const ref2 = distToSegment(px, py, 284 * s, 294 * s, 304 * s, 268 * s);
          if (Math.min(ref1, ref2) <= 2.5 * s) blend(idx, 255, 255, 255, 0.45);
        }
      }

      // 9. Boca
      if (config.exp === 'cat') {
        const m1 = distToSegment(px, py, 234 * s, 314 * s, 245 * s, 323 * s);
        const m2 = distToSegment(px, py, 245 * s, 323 * s, 256 * s, 314 * s);
        const m3 = distToSegment(px, py, 256 * s, 314 * s, 267 * s, 323 * s);
        const m4 = distToSegment(px, py, 267 * s, 323 * s, 278 * s, 314 * s);
        if (Math.min(m1, m2, m3, m4) <= 4.5 * s) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
        }
      } else {
        const m1 = distToSegment(px, py, 238 * s, 314 * s, 256 * s, 324 * s);
        const m2 = distToSegment(px, py, 256 * s, 324 * s, 274 * s, 314 * s);
        if (Math.min(m1, m2) <= 4.5 * s) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
        }
      }
    }
  }

  return encodePng(size, size, rgba);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    Buffer.from(rgba.buffer, y * stride, stride).copy(raw, rowStart + 1);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const rawSize = Number(req.query.size);
  const size = rawSize === 512 ? 512 : rawSize === 256 ? 256 : 192;

  const color = Object.prototype.hasOwnProperty.call(SLIME_COLORS, req.query.color)
    ? req.query.color
    : 'mint';
  const bg = Object.prototype.hasOwnProperty.call(BG_THEMES, req.query.bg)
    ? req.query.bg
    : 'forest';
  const validStyles = new Set(['glossy', 'split_crimson', 'split_pastel', 'galaxy']);
  const style = validStyles.has(req.query.style) ? req.query.style : 'glossy';
  const validEffects = new Set(['stars', 'neon_ring', 'hearts', 'sparkles', 'none']);
  const effect = validEffects.has(req.query.effect) ? req.query.effect : 'stars';
  const validAcc = new Set([
    'sprout',
    'headphones',
    'cat_ears',
    'crown',
    'bow',
    'cool_glasses',
    'wizard_hat',
    'none',
  ]);
  const acc = validAcc.has(req.query.acc) ? req.query.acc : 'sprout';
  const validExp = new Set(['happy', 'excited', 'wink', 'love', 'cat', 'sleepy']);
  const exp = validExp.has(req.query.exp) ? req.query.exp : 'happy';

  const png = renderPngBuffer(size, { color, style, bg, effect, acc, exp });

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.status(200).send(png);
}