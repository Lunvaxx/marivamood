import { useEffect, useId, useRef } from 'react';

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
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const trail = [];
    const MAX_AGE_MS = 230;
    let pointerX = -100;
    let pointerY = -100;
    let visible = false;
    let accentColor = '#b68aff';
    let lastColorRead = 0;
    let rafId = 0;

    function onPointerMove(e) {
      if (e.pointerType === 'touch') {
        visible = false;
        arrowEl.style.opacity = '0';
        return;
      }

      pointerX = e.clientX;
      pointerY = e.clientY;

      if (!visible) {
        visible = true;
        arrowEl.style.opacity = '1';
      }

      // Posicionar la punta exacta de la flechita en (clientX, clientY) sin retraso
      arrowEl.style.transform = `translate3d(${(pointerX - 3).toFixed(1)}px, ${(pointerY - 3).toFixed(1)}px, 0)`;

      // La estela nace ligeramente detrás de la flecha para no tapar la punta
      trail.push({
        x: pointerX + 7,
        y: pointerY + 9,
        t: performance.now(),
      });

      if (trail.length > 42) {
        trail.shift();
      }
    }

    function onPointerLeave() {
      visible = false;
      arrowEl.style.opacity = '0';
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    function render(now) {
      if (now - lastColorRead > 350) {
        lastColorRead = now;
        const cssAccent = getComputedStyle(document.documentElement)
          .getPropertyValue('--accent')
          .trim();
        if (cssAccent) accentColor = cssAccent;
      }

      ctx.clearRect(0, 0, width, height);

      while (trail.length > 0 && now - trail[0].t > MAX_AGE_MS) {
        trail.shift();
      }

      if (visible && trail.length > 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < trail.length - 1; i += 1) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const p2 = trail[i + 1];
          const midX = (p1.x + p2.x) * 0.5;
          const midY = (p1.y + p2.y) * 0.5;

          const age = (now - p1.t) / MAX_AGE_MS;
          const life = Math.max(0, 1 - age);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.quadraticCurveTo(p1.x, p1.y, midX, midY);
          ctx.strokeStyle = accentColor;
          ctx.globalAlpha = life * 0.45;
          ctx.lineWidth = Math.max(1.2, life * 7.5);
          ctx.stroke();
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    }

    rafId = window.requestAnimationFrame(render);

    return () => {
      root.classList.remove('has-slime-cursor');
      window.cancelAnimationFrame(rafId);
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
          filter: 'drop-shadow(0 3px 8px rgba(0, 0, 0, 0.38))',
        }}
      >
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <defs>
            <linearGradient id={`cursor-grad-${uid}`} x1="3" y1="3" x2="20" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="38%" stopColor="var(--accent, #b68aff)" />
              <stop offset="100%" stopColor="var(--accent, #8b5cf6)" />
            </linearGradient>
          </defs>

          {/* Cuerpo redondeado de la flechita */}
          <path
            d="M3.5 3.5 L3.5 21.2 C3.5 22.3 4.8 22.9 5.6 22.1 L9.6 18.3 L12.9 24.6 C13.4 25.5 14.5 25.8 15.4 25.3 C16.3 24.8 16.6 23.7 16.1 22.8 L12.8 16.5 L18.4 16.5 C19.5 16.5 20.1 15.2 19.3 14.4 L5.6 2.8 C4.7 2.1 3.5 2.6 3.5 3.5 Z"
            fill={`url(#cursor-grad-${uid})`}
            stroke="#ffffff"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Detalle brillante interior */}
          <circle cx="8.3" cy="11.2" r="1.7" fill="#ffffff" fillOpacity="0.85" />
        </svg>
      </div>
    </>
  );
}