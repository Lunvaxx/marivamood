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

function cubicBezier1D(p0, p1, p2, p3, t) {
  const inv = 1 - t;
  return (
    inv * inv * inv * p0 +
    3 * inv * inv * t * p1 +
    3 * inv * t * t * p2 +
    t * t * t * p3
  );
}

// Curva ancha y bajita estilo Rimuru (M26 142 C24 96, 56 68, 100 68 C144 68, 176 96, 174 142...)
function buildSlimeEdges(size) {
  const k = size / 200;
  const leftEdge = new Float32Array(size);
  const rightEdge = new Float32Array(size);
  leftEdge.fill(Number.NaN);
  rightEdge.fill(Number.NaN);

  const rightSamples = [];
  const leftSamples = [];
  const STEPS = 180;

  for (let i = 0; i <= STEPS; i += 1) {
    const t = i / STEPS;
    rightSamples.push({
      x: cubicBezier1D(100, 144, 176, 174, t) * k,
      y: cubicBezier1D(68, 68, 96, 142, t) * k,
    });
    leftSamples.push({
      x: cubicBezier1D(100, 56, 24, 26, t) * k,
      y: cubicBezier1D(68, 68, 96, 142, t) * k,
    });
  }

  for (let i = 1; i <= STEPS; i += 1) {
    const t = i / STEPS;
    rightSamples.push({
      x: cubicBezier1D(174, 172, 146, 100, t) * k,
      y: cubicBezier1D(142, 164, 170, 170, t) * k,
    });
    leftSamples.push({
      x: cubicBezier1D(26, 28, 54, 100, t) * k,
      y: cubicBezier1D(142, 164, 170, 170, t) * k,
    });
  }

  function fillSide(samples, targetArr) {
    for (let i = 0; i < samples.length - 1; i += 1) {
      const a = samples[i];
      const b = samples[i + 1];
      const yStart = Math.max(0, Math.floor(Math.min(a.y, b.y)));
      const yEnd = Math.min(size - 1, Math.ceil(Math.max(a.y, b.y)));
      for (let y = yStart; y <= yEnd; y += 1) {
        const py = y + 0.5;
        const denom = b.y - a.y;
        const u = Math.abs(denom) < 1e-6 ? 0.5 : Math.max(0, Math.min(1, (py - a.y) / denom));
        targetArr[y] = a.x + (b.x - a.x) * u;
      }
    }
  }

  fillSide(leftSamples, leftEdge);
  fillSide(rightSamples, rightEdge);
  return { leftEdge, rightEdge, topY: 68 * k, botY: 170 * k };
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
  const k = size / 200;
  const slime = SLIME_COLORS[config.color] || SLIME_COLORS.mint;
  const bg = BG_THEMES[config.bg] || BG_THEMES.forest;
  const isLightBg = config.bg === 'cream';
  const { leftEdge, rightEdge, topY, botY } = buildSlimeEdges(size);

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
    const lX = leftEdge[y];
    const rX = rightEdge[y];
    const hasRow = !Number.isNaN(lX) && !Number.isNaN(rX);

    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const idx = (y * size + x) * 4;

      const bgDist = roundedRectSdf(px, py, 0, 0, size, size, 44 * k);
      if (bgDist > 1.2) continue;
      const bgAlpha = bgDist <= -0.6 ? 1 : Math.max(0, Math.min(1, 0.5 - bgDist));

      const gradT = (px + py) / (2 * size);
      const baseBg = mixRgb(bg.top, bg.bottom, gradT);
      const auraDist = Math.hypot(px - 100 * k, py - 122 * k);
      const auraT = Math.max(0, 1 - auraDist / (96 * k)) * 0.28;
      const finalBg = mixRgb(baseBg, bg.accent, auraT);
      blend(idx, finalBg[0], finalBg[1], finalBg[2], bgAlpha);

      if (config.effect === 'neon_ring') {
        const ringDist = Math.abs(roundedRectSdf(px, py, 10 * k, 10 * k, 180 * k, 180 * k, 36 * k));
        if (ringDist < 5.5 * k) {
          const glow = Math.pow(1 - ringDist / (5.5 * k), 1.8) * 0.9;
          blend(idx, bg.accent[0], bg.accent[1], bg.accent[2], glow * bgAlpha);
        }
      } else if (config.effect === 'stars') {
        const starCol = isLightBg ? [217, 119, 6] : [254, 240, 138];
        const st =
          fourPointStarAlpha(px, py, 32 * k, 44 * k, 7.5 * k, 2.3 * k) +
          fourPointStarAlpha(px, py, 168 * k, 46 * k, 9 * k, 2.8 * k) +
          fourPointStarAlpha(px, py, 26 * k, 152 * k, 6 * k, 2 * k) +
          fourPointStarAlpha(px, py, 174 * k, 148 * k, 7 * k, 2.2 * k);
        if (st > 0) blend(idx, starCol[0], starCol[1], starCol[2], st * bgAlpha);
      } else if (config.effect === 'hearts') {
        const ht =
          heartAlpha(px, py, 34 * k, 48 * k, 10 * k) +
          heartAlpha(px, py, 166 * k, 50 * k, 12 * k) +
          heartAlpha(px, py, 30 * k, 150 * k, 9 * k) +
          heartAlpha(px, py, 170 * k, 148 * k, 10 * k);
        if (ht > 0) blend(idx, 251, 113, 133, ht * bgAlpha);
      } else if (config.effect === 'sparkles') {
        const dots = [
          [32, 44, 2.8],
          [50, 34, 1.8],
          [166, 42, 3.2],
          [154, 58, 1.8],
          [26, 146, 2.6],
          [174, 144, 2.8],
          [100, 30, 2.2],
        ];
        for (const [dx, dy, dr] of dots) {
          const dd = Math.hypot(px - dx * k, py - dy * k);
          if (dd <= dr * k + 1) {
            const a = Math.max(0, Math.min(1, dr * k + 0.5 - dd)) * 0.65;
            if (isLightBg) blend(idx, 21, 128, 61, a);
            else blend(idx, 255, 255, 255, a);
          }
        }
      }

      // Sombra bajo la base Rimuru
      const shNorm = Math.hypot((px - 100 * k) / (70 * k), (py - 172 * k) / (10 * k));
      if (shNorm <= 1.08) {
        const shAlpha = Math.max(0, Math.min(1, (1.08 - shNorm) * 8)) * (isLightBg ? 0.2 : 0.42);
        blend(idx, 8, 12, 20, shAlpha);
      }

      // Accesorios traseros adaptados a la cúpula Rimuru (topY = 68)
      if (config.acc === 'cat_ears') {
        const inLeft = pointInTriangle(px, py, 48 * k, 88 * k, 36 * k, 52 * k, 74 * k, 72 * k);
        const inRight = pointInTriangle(px, py, 152 * k, 88 * k, 164 * k, 52 * k, 126 * k, 72 * k);
        if (inLeft || inRight) {
          blend(idx, 255, 255, 255, 0.85);
          const inLeftInner = pointInTriangle(px, py, 51 * k, 82 * k, 43 * k, 60 * k, 67 * k, 73 * k);
          const inRightInner = pointInTriangle(px, py, 149 * k, 82 * k, 157 * k, 60 * k, 133 * k, 73 * k);
          if (inLeftInner || inRightInner) {
            blend(idx, 253, 164, 175, 1);
          }
        }
      } else if (config.acc === 'wizard_hat') {
        const brimNorm = Math.hypot((px - 100 * k) / (48 * k), (py - 70 * k) / (9 * k));
        const inCone = pointInTriangle(px, py, 70 * k, 69 * k, 104 * k, 30 * k, 130 * k, 69 * k);
        if (brimNorm <= 1 || inCone) {
          blend(idx, 76, 29, 149, 1);
          if (inCone && py >= 62 * k && py <= 68 * k) {
            blend(idx, 250, 204, 21, 1);
          }
          const hatStar = fourPointStarAlpha(px, py, 101 * k, 50 * k, 5 * k, 1.6 * k);
          if (hatStar > 0) blend(idx, 254, 240, 138, hatStar);
        }
      } else if (config.acc === 'crown') {
        const c1 = pointInTriangle(px, py, 76 * k, 70 * k, 72 * k, 48 * k, 92 * k, 70 * k);
        const c2 = pointInTriangle(px, py, 86 * k, 70 * k, 100 * k, 42 * k, 114 * k, 70 * k);
        const c3 = pointInTriangle(px, py, 108 * k, 70 * k, 128 * k, 48 * k, 124 * k, 70 * k);
        if (c1 || c2 || c3) {
          blend(idx, 250, 204, 21, 1);
          if (Math.hypot(px - 100 * k, py - 60 * k) <= 2.8 * k) {
            blend(idx, 251, 113, 133, 1);
          }
        }
      } else if (config.acc === 'sprout') {
        const stemDist = distToSegment(px, py, 100 * k, 70 * k, 100 * k, 46 * k);
        if (stemDist <= 2.4 * k) blend(idx, 52, 211, 153, 1);
        const leaf1 = Math.hypot((px - 89 * k) / (10 * k), (py - 50 * k) / (5 * k));
        const leaf2 = Math.hypot((px - 111 * k) / (10 * k), (py - 47 * k) / (5 * k));
        if (leaf1 <= 1 || leaf2 <= 1) blend(idx, 110, 231, 183, 1);
      } else if (config.acc === 'bow') {
        const b1 = pointInTriangle(px, py, 138 * k, 72 * k, 122 * k, 62 * k, 122 * k, 82 * k);
        const b2 = pointInTriangle(px, py, 138 * k, 72 * k, 154 * k, 62 * k, 154 * k, 82 * k);
        if (b1 || b2) blend(idx, 255, 122, 168, 1);
        if (Math.hypot(px - 138 * k, py - 72 * k) <= 4.5 * k) blend(idx, 255, 209, 226, 1);
      }

      // Cuerpo gelatinoso estilo Rimuru
      let bodyDist = 999;
      if (hasRow) {
        const horizDist = Math.max(lX - px, px - rX);
        const vertDist = Math.max(topY - py, py - botY);
        bodyDist = Math.max(horizDist, vertDist);
      }

      if (bodyDist <= 1.2) {
        const bodyAlpha = bodyDist <= -0.6 ? 1 : Math.max(0, Math.min(1, 0.5 - bodyDist));
        let bodyRgb;

        if (config.style === 'split_crimson') {
          const t = (py - topY) / (botY - topY);
          bodyRgb =
            px < 100 * k
              ? mixRgb([71, 85, 105], [15, 23, 42], t)
              : mixRgb([251, 113, 133], [159, 18, 57], t);
        } else if (config.style === 'split_pastel') {
          const t = (py - topY) / (botY - topY);
          bodyRgb =
            px < 100 * k
              ? mixRgb([167, 243, 208], [16, 185, 129], t)
              : mixRgb([243, 232, 255], [168, 85, 247], t);
        } else if (config.style === 'galaxy') {
          const t = ((px - 26 * k) + (py - 68 * k)) / (250 * k);
          bodyRgb =
            t < 0.5
              ? mixRgb([56, 189, 248], [168, 85, 247], t * 2)
              : mixRgb([168, 85, 247], [236, 72, 153], (t - 0.5) * 2);
        } else {
          const rad = Math.hypot(px - 68 * k, py - 88 * k) / (112 * k);
          bodyRgb =
            rad < 0.45
              ? mixRgb(slime.light, slime.main, rad / 0.45)
              : mixRgb(slime.main, slime.dark, (rad - 0.45) / 0.55);
        }

        blend(idx, bodyRgb[0], bodyRgb[1], bodyRgb[2], bodyAlpha);

        if (config.style === 'galaxy') {
          const gStars =
            fourPointStarAlpha(px, py, 58 * k, 104 * k, 4.5 * k, 1.3 * k) +
            fourPointStarAlpha(px, py, 142 * k, 100 * k, 4 * k, 1.2 * k) +
            fourPointStarAlpha(px, py, 100 * k, 154 * k, 4.2 * k, 1.2 * k);
          if (gStars > 0) blend(idx, 255, 255, 255, gStars * 0.85 * bodyAlpha);
        }

        // Brillo especular Rimuru
        const shineDist = distToSegment(px, py, 58 * k, 88 * k, 98 * k, 78 * k);
        if (shineDist <= 3.2 * k) {
          const shA = Math.max(0, Math.min(1, (3.2 * k - shineDist) / (1.4 * k))) * 0.65;
          blend(idx, 255, 255, 255, shA * bodyAlpha);
        }
        if (Math.hypot(px - 48 * k, py - 100 * k) <= 3.2 * k) {
          blend(idx, 255, 255, 255, 0.58 * bodyAlpha);
        }

        if (bodyDist > -2.4 * k) {
          blend(idx, 255, 255, 255, 0.36 * bodyAlpha);
        }
      }

      if (config.acc === 'headphones') {
        const bandDist = Math.abs(Math.hypot(px - 100 * k, py - 118 * k) - 68 * k);
        if (py < 120 * k && bandDist <= 3.6 * k) {
          blend(idx, 226, 232, 240, 1);
        }
        const leftCup = roundedRectSdf(px, py, 21 * k, 104 * k, 16 * k, 32 * k, 8 * k);
        const rightCup = roundedRectSdf(px, py, 163 * k, 104 * k, 16 * k, 32 * k, 8 * k);
        if (leftCup <= 0.6 || rightCup <= 0.6) {
          blend(idx, slime.main[0], slime.main[1], slime.main[2], 1);
        }
      }

      // Mofletes Rimuru
      const cheekL = Math.hypot((px - 58 * k) / (9.5 * k), (py - 133 * k) / (5.2 * k));
      const cheekR = Math.hypot((px - 142 * k) / (9.5 * k), (py - 133 * k) / (5.2 * k));
      if (cheekL <= 1 || cheekR <= 1) {
        blend(idx, 255, 120, 160, 0.46);
      }

      // Ojos y expresión
      const faceCol = [30, 27, 46];
      if (config.exp === 'excited') {
        const e1 = Math.min(
          distToSegment(px, py, 68 * k, 123 * k, 76 * k, 115 * k),
          distToSegment(px, py, 76 * k, 115 * k, 84 * k, 123 * k)
        );
        const e2 = Math.min(
          distToSegment(px, py, 116 * k, 123 * k, 124 * k, 115 * k),
          distToSegment(px, py, 124 * k, 115 * k, 132 * k, 123 * k)
        );
        if (Math.min(e1, e2) <= 2.4 * k) blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
      } else if (config.exp === 'wink') {
        const dLeft = Math.hypot(px - 76 * k, py - 121 * k);
        if (dLeft <= 7 * k) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
          if (Math.hypot(px - 78.2 * k, py - 118.2 * k) <= 2.4 * k) blend(idx, 255, 255, 255, 1);
        }
        const eRight = Math.min(
          distToSegment(px, py, 116 * k, 123 * k, 124 * k, 115 * k),
          distToSegment(px, py, 124 * k, 115 * k, 132 * k, 123 * k)
        );
        if (eRight <= 2.4 * k) blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
      } else if (config.exp === 'love') {
        const h1 = heartAlpha(px, py, 76 * k, 122 * k, 9.5 * k);
        const h2 = heartAlpha(px, py, 124 * k, 122 * k, 9.5 * k);
        if (h1 > 0 || h2 > 0) blend(idx, 244, 63, 94, Math.max(h1, h2));
      } else if (config.exp === 'sleepy') {
        const s1 = distToSegment(px, py, 68 * k, 122 * k, 84 * k, 122 * k);
        const s2 = distToSegment(px, py, 116 * k, 122 * k, 132 * k, 122 * k);
        if (Math.min(s1, s2) <= 2.4 * k) blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
      } else {
        const dLeft = Math.hypot(px - 76 * k, py - 121 * k);
        const dRight = Math.hypot(px - 124 * k, py - 121 * k);
        if (dLeft <= 7 * k || dRight <= 7 * k) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
          if (
            Math.hypot(px - 78.2 * k, py - 118.2 * k) <= 2.4 * k ||
            Math.hypot(px - 126.2 * k, py - 118.2 * k) <= 2.4 * k
          ) {
            blend(idx, 255, 255, 255, 1);
          }
        }
      }

      if (config.acc === 'cool_glasses') {
        const gL = roundedRectSdf(px, py, 58 * k, 111 * k, 34 * k, 19 * k, 5 * k);
        const gR = roundedRectSdf(px, py, 108 * k, 111 * k, 34 * k, 19 * k, 5 * k);
        const bridge = px >= 91 * k && px <= 109 * k && py >= 116 * k && py <= 121 * k;
        if (gL <= 0.5 || gR <= 0.5 || bridge) {
          blend(idx, 15, 23, 42, 1);
          const ref1 = distToSegment(px, py, 66 * k, 125 * k, 74 * k, 115 * k);
          const ref2 = distToSegment(px, py, 116 * k, 125 * k, 124 * k, 115 * k);
          if (Math.min(ref1, ref2) <= 1.2 * k) blend(idx, 255, 255, 255, 0.5);
        }
      }

      // Boquita
      if (config.exp === 'cat') {
        const m1 = distToSegment(px, py, 91 * k, 132 * k, 95.5 * k, 136 * k);
        const m2 = distToSegment(px, py, 95.5 * k, 136 * k, 100 * k, 132 * k);
        const m3 = distToSegment(px, py, 100 * k, 132 * k, 104.5 * k, 136 * k);
        const m4 = distToSegment(px, py, 104.5 * k, 136 * k, 109 * k, 132 * k);
        if (Math.min(m1, m2, m3, m4) <= 2.1 * k) {
          blend(idx, faceCol[0], faceCol[1], faceCol[2], 1);
        }
      } else {
        const m1 = distToSegment(px, py, 92 * k, 132 * k, 100 * k, 137 * k);
        const m2 = distToSegment(px, py, 100 * k, 137 * k, 108 * k, 132 * k);
        if (Math.min(m1, m2) <= 2.1 * k) {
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
  ihdr[8] = 8;
  ihdr[9] = 6;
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