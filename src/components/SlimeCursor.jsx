import { useEffect, useRef } from 'react';

export default function SlimeCursor({ enabled = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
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
    const MAX_AGE_MS = 240;
    let accentColor = '#b68aff';
    let lastColorRead = 0;
    let rafId = 0;

    function onPointerMove(e) {
      const now = performance.now();
      trail.push({ x: e.clientX, y: e.clientY, t: now });
      if (trail.length > 48) {
        trail.shift();
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    function render(now) {
      // Leer el color activo de la paleta sin forzar cálculos en cada frame
      if (now - lastColorRead > 400) {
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

      if (trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < trail.length; i += 1) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const age = (now - p1.t) / MAX_AGE_MS;
          const life = Math.max(0, 1 - age);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = accentColor;
          ctx.globalAlpha = life * 0.42;
          ctx.lineWidth = Math.max(1.5, life * 9);
          ctx.stroke();
        }

        const head = trail[trail.length - 1];
        ctx.beginPath();
        ctx.arc(head.x, head.y, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.72;
        ctx.fill();

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    }

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    />
  );
}