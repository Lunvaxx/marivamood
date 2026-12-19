import { useEffect, useId, useRef } from 'react';

function parseCssColorToRgb(raw) {
  const value = String(raw || '').trim();
  if (value.startsWith('#')) {
    let hex = value.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    if (hex.length === 6) {
      const num = Number.parseInt(hex, 16);
      if (!Number.isNaN(num)) {
        return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
      }
    }
  }
  const rgbMatch = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return `${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}`;
  }
  return '126, 196, 114';
}

function buildSmoothPoints(rawPoints) {
  const len = rawPoints.length;
  if (len < 2) return rawPoints;

  const smooth = [rawPoints[0]];
  let prevMid = rawPoints[0];

  for (let i = 1; i < len - 1; i += 1) {
    const p1 = rawPoints[i];
    const p2 = rawPoints[i + 1];
    const nextMid = {
      x: (p1.x + p2.x) * 0.5,
      y: (p1.y + p2.y) * 0.5,
      t: (p1.t + p2.t) * 0.5,
    };

    const dist = Math.hypot(nextMid.x - prevMid.x, nextMid.y - prevMid.y);
    const steps = Math.min(8, Math.max(1, Math.ceil(dist / 8)));

    for (let s = 1; s <= steps; s += 1) {
      const u = s / steps;
      const inv = 1 - u;
      smooth.push({
        x: inv * inv * prevMid.x + 2 * inv * u * p1.x + u * u * nextMid.x,
        y: inv * inv * prevMid.y + 2 * inv * u * p1.y + u * u * nextMid.y,
        t: prevMid.t + (nextMid.t - prevMid.t) * u,
      });
    }

    prevMid = nextMid;
  }

  const last = rawPoints[len - 1];
  const endDist = Math.hypot(last.x - prevMid.x, last.y - prevMid.y);
  const endSteps = Math.min(6, Math.max(1, Math.ceil(endDist / 8)));
  for (let s = 1; s <= endSteps; s += 1) {
    const u = s / endSteps;
    smooth.push({
      x: prevMid.x + (last.x - prevMid.x) * u,
      y: prevMid.y + (last.y - prevMid.y) * u,
      t: prevMid.t + (last.t - prevMid.t) * u,
    });
  }

  return smooth;
}

export default function SlimeCursor({ enabled = true }) {
  const uid = useId().replace(/:/g, '');
  const canvasRef = useRef(null);
  const arrowRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    if (!enabled) {
      root.classList.remove('has-slime-cursor');
      return undefined;
    }

    root.classList.add('has-slime-cursor');

    const canvas = canvasRef.current;
    const arrowEl = arrowRef.current;
    if (!canvas || !arrowEl) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = window.innerWidth;
    let height = window.innerHeight;
    let hasDrawnTrail = false;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hasDrawnTrail = false;
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    let accentRgb = parseCssColorToRgb(
      getComputedStyle(root).getPropertyValue('--accent')
    );

    const themeObserver = new MutationObserver(() => {
      accentRgb = parseCssColorToRgb(
        getComputedStyle(root).getPropertyValue('--accent')
      );
    });
    themeObserver.observe(root, {
      attributes: true,
      attributeFilter: ['data-palette', 'data-theme', 'style'],
    });

    const trail = [];
    const MAX_AGE_MS = 185;
    let visible = false;
    let rafId = 0;

    function ensureAnimating() {
      if (!rafId) {
        rafId = window.requestAnimationFrame(render);
      }
    }

    function onPointerMove(e) {
      if (e.pointerType === 'touch') {
        visible = false;
        arrowEl.style.opacity = '0';
        return;
      }

      const x = e.clientX;
      const y = e.clientY;

      if (!visible) {
        visible = true;
        arrowEl.style.opacity = '1';
      }

      arrowEl.style.transform = `translate3d(${(x - 3).toFixed(1)}px, ${(y - 3).toFixed(1)}px, 0)`;

      const now = performance.now();
      const tx = x + 6;
      const ty = y + 8;
      const prev = trail[trail.length - 1];

      if (!prev || Math.hypot(tx - prev.x, ty - prev.y) >= 1.5) {
        trail.push({ x: tx, y: ty, t: now });
        if (trail.length > 28) {
          trail.shift();
        }
      } else {
        prev.t = now;
      }

      ensureAnimating();
    }

    function onPointerLeave() {
      visible = false;
      arrowEl.style.opacity = '0';
      trail.length = 0;
      if (hasDrawnTrail) {
        ctx.clearRect(0, 0, width, height);
        hasDrawnTrail = false;
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    function render(now) {
      rafId = 0;

      while (trail.length > 0 && now - trail[0].t > MAX_AGE_MS) {
        trail.shift();
      }

      if (!visible || trail.length === 0) {
        if (hasDrawnTrail) {
          ctx.clearRect(0, 0, width, height);
          hasDrawnTrail = false;
        }
        return;
      }

      if (trail.length === 1) {
        if (hasDrawnTrail) {
          ctx.clearRect(0, 0, width, height);
          hasDrawnTrail = false;
        }
        ensureAnimating();
        return;
      }

      const pts = buildSmoothPoints(trail);
      const count = pts.length;
      const leftPts = new Array(count);
      const rightPts = new Array(count);
      const maxRadius = 4.3;

      let headNx = 0;
      let headNy = 0;
      let headDx = 1;
      let headDy = 0;
      let headRadius = 0;

      for (let i = 0; i < count; i += 1) {
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(count - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;

        const life = Math.max(0, Math.min(1, 1 - (now - pts[i].t) / MAX_AGE_MS));
        const pos = i / (count - 1);
        const r = maxRadius * Math.pow(life * pos, 0.85);

        leftPts[i] = { x: pts[i].x + nx * r, y: pts[i].y + ny * r };
        rightPts[i] = { x: pts[i].x - nx * r, y: pts[i].y - ny * r };

        if (i === count - 1) {
          headNx = nx;
          headNy = ny;
          headDx = ux;
          headDy = uy;
          headRadius = r;
        }
      }

      const tail = pts[0];
      const head = pts[count - 1];

      ctx.clearRect(0, 0, width, height);
      hasDrawnTrail = true;

      ctx.beginPath();
      ctx.moveTo(leftPts[0].x, leftPts[0].y);

      for (let i = 1; i < count; i += 1) {
        ctx.lineTo(leftPts[i].x, leftPts[i].y);
      }

      const tipX = head.x + headDx * headRadius;
      const tipY = head.y + headDy * headRadius;
      ctx.quadraticCurveTo(
        tipX + headNx * headRadius * 0.55,
        tipY + headNy * headRadius * 0.55,
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        tipX - headNx * headRadius * 0.55,
        tipY - headNy * headRadius * 0.55,
        rightPts[count - 1].x,
        rightPts[count - 1].y
      );

      for (let i = count - 2; i >= 0; i -= 1) {
        ctx.lineTo(rightPts[i].x, rightPts[i].y);
      }

      ctx.closePath();

      const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      grad.addColorStop(0, `rgba(${accentRgb}, 0)`);
      grad.addColorStop(0.55, `rgba(${accentRgb}, 0.25)`);
      grad.addColorStop(1, `rgba(${accentRgb}, 0.56)`);

      ctx.fillStyle = grad;
      ctx.fill();

      ensureAnimating();
    }

    return () => {
      root.classList.remove('has-slime-cursor');
      if (rafId) window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 9998,
        }}
      />

      <div
        ref={arrowRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          opacity: 0,
          pointerEvents: 'none',
          zIndex: 9999,
          willChange: 'transform',
        }}
      >
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <defs>
            <linearGradient
              id={`cursor-grad-${uid}`}
              x1="3"
              y1="3"
              x2="20"
              y2="23"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="38%" stopColor="var(--accent, #7ec472)" />
              <stop offset="100%" stopColor="var(--accent, #4e9e45)" />
            </linearGradient>
          </defs>

          <path
            d="M4.7 5.3 L4.7 23 C4.7 24.1 6 24.7 6.8 23.9 L10.8 20.1 L14.1 26.4 C14.6 27.3 15.7 27.6 16.6 27.1 C17.5 26.6 17.8 25.5 17.3 24.6 L14 18.3 L19.6 18.3 C20.7 18.3 21.3 17 20.5 16.2 L6.8 4.6 C5.9 3.9 4.7 4.4 4.7 5.3 Z"
            fill="rgba(0, 0, 0, 0.28)"
          />

          <path
            d="M3.5 3.5 L3.5 21.2 C3.5 22.3 4.8 22.9 5.6 22.1 L9.6 18.3 L12.9 24.6 C13.4 25.5 14.5 25.8 15.4 25.3 C16.3 24.8 16.6 23.7 16.1 22.8 L12.8 16.5 L18.4 16.5 C19.5 16.5 20.1 15.2 19.3 14.4 L5.6 2.8 C4.7 2.1 3.5 2.6 3.5 3.5 Z"
            fill={`url(#cursor-grad-${uid})`}
            stroke="#ffffff"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          <circle cx="8.3" cy="11.2" r="1.7" fill="#ffffff" fillOpacity="0.85" />
        </svg>
      </div>
    </>
  );
}