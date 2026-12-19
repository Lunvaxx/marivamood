import { useEffect, useRef, useState } from 'react';

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="tab"], [role="menuitem"]';

const TRAIL_LIFETIME_MS = 380;

function readAccentRgb() {
  if (typeof window === 'undefined') return '182, 138, 255';
  const probe = document.createElement('span');
  probe.style.color = 'var(--accent)';
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();

  const match = computed.match(/\d+/g);
  if (match && match.length >= 3) {
    return `${match[0]}, ${match[1]}, ${match[2]}`;
  }
  return '182, 138, 255';
}

function buildWateryRibbon(ctx, points, now, widthScale, offsetX = 0, offsetY = 0) {
  if (points.length < 3) return false;

  const left = [];
  const right = [];
  const lastIdx = points.length - 1;

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(lastIdx, i + 1)];

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const ageRatio = Math.max(0, 1 - (now - p.born) / TRAIL_LIFETIME_MS);
    const posRatio = i / lastIdx;

    // Afinado suave en la cola y encuentro limpio bajo la flecha
    const taper = Math.sin(posRatio * Math.PI * 0.52) * Math.pow(ageRatio, 0.72);
    // Ondulación acuosa sutil a lo largo del caminito
    const ripple = 1 + 0.18 * Math.sin(posRatio * 11 - now * 0.011);
    const halfW = Math.max(0.2, p.baseRadius * widthScale * taper * ripple);

    const cx = p.x + offsetX;
    const cy = p.y + offsetY;

    left.push({ x: cx + nx * halfW, y: cy + ny * halfW });
    right.push({ x: cx - nx * halfW, y: cy - ny * halfW });
  }

  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);

  for (let i = 1; i < left.length - 1; i += 1) {
    const midX = (left[i].x + left[i + 1].x) * 0.5;
    const midY = (left[i].y + left[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(left[i].x, left[i].y, midX, midY);
  }
  const lastLeft = left[left.length - 1];
  const lastRight = right[right.length - 1];
  const tip = points[lastIdx];

  ctx.lineTo(lastLeft.x, lastLeft.y);
  ctx.quadraticCurveTo(
    tip.x + offsetX,
    tip.y + offsetY,
    lastRight.x,
    lastRight.y
  );

  for (let i = right.length - 2; i >= 1; i -= 1) {
    const midX = (right[i].x + right[i - 1].x) * 0.5;
    const midY = (right[i].y + right[i - 1].y) * 0.5;
    ctx.quadraticCurveTo(right[i].x, right[i].y, midX, midY);
  }

  ctx.lineTo(right[0].x, right[0].y);
  ctx.closePath();
  return true;
}

export default function SlimeCursor({ enabled = true }) {
  const [supported, setSupported] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [hovering, setHovering] = useState(false);

  const headRef = useRef(null);
  const canvasRef = useRef(null);
  const visibleRef = useRef(false);
  const accentRgbRef = useRef('182, 138, 255');
  const lastAnchorRef = useRef(null);
  const trailRef = useRef([]);
  const rafRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(pointer: fine)');
    const updateSupport = () => setSupported(mq.matches);
    updateSupport();
    mq.addEventListener('change', updateSupport);
    return () => mq.removeEventListener('change', updateSupport);
  }, []);

  const isActive = enabled && supported;

  useEffect(() => {
    if (!isActive) {
      document.documentElement.classList.remove('has-slime-cursor');
      visibleRef.current = false;
      setVisible(false);
      trailRef.current = [];
      return undefined;
    }

    document.documentElement.classList.add('has-slime-cursor');
    accentRgbRef.current = readAccentRgb();

    const observer = new MutationObserver(() => {
      accentRgbRef.current = readAccentRgb();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'data-palette', 'data-theme'],
    });

    const canvas = canvasRef.current;
    const ctx = canvas ? canvas.getContext('2d') : null;

    function resizeCanvas() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    function handleMove(event) {
      const { clientX, clientY } = event;
      const now = performance.now();

      if (headRef.current) {
        headRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
      }

      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }

      const ax = clientX + 11;
      const ay = clientY + 11;
      const prev = lastAnchorRef.current;

      if (prev) {
        const dx = ax - prev.x;
        const dy = ay - prev.y;
        const dist = Math.hypot(dx, dy);

        if (dist >= 2) {
          const nx = -dy / dist;
          const ny = dx / dist;
          const steps = Math.min(5, Math.max(1, Math.floor(dist / 8)));

          for (let s = 1; s <= steps; s += 1) {
            const frac = s / steps;
            const px = prev.x + dx * frac;
            const py = prev.y + dy * frac;
            const drift = Math.sin(now * 0.015 + s * 0.7) * Math.min(14, dist * 0.35);

            trailRef.current.push({
              x: px,
              y: py,
              vx: nx * drift,
              vy: ny * drift,
              born: now,
              baseRadius: Math.min(6.6, 4.4 + dist * 0.03),
            });
          }
          lastAnchorRef.current = { x: ax, y: ay };
        }
      } else {
        trailRef.current.push({
          x: ax,
          y: ay,
          vx: 0,
          vy: 0,
          born: now,
          baseRadius: 5.0,
        });
        lastAnchorRef.current = { x: ax, y: ay };
      }

      if (trailRef.current.length > 75) {
        trailRef.current.splice(0, trailRef.current.length - 75);
      }

      const targetEl = event.target instanceof Element ? event.target : null;
      setHovering(Boolean(targetEl && targetEl.closest(INTERACTIVE_SELECTOR)));
    }

    function handleDown() {
      setPressed(true);
    }

    function handleUp() {
      setPressed(false);
    }

    function handleLeave() {
      visibleRef.current = false;
      lastAnchorRef.current = null;
      setVisible(false);
      setPressed(false);
    }

    let lastFrame = performance.now();

    function render(now) {
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      if (ctx && canvas) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        const rgb = accentRgbRef.current;
        const trail = trailRef.current;

        let writeIdx = 0;
        for (let i = 0; i < trail.length; i += 1) {
          const pt = trail[i];
          if (now - pt.born < TRAIL_LIFETIME_MS) {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 0.88;
            pt.vy *= 0.88;
            trail[writeIdx] = pt;
            writeIdx += 1;
          }
        }
        trail.length = writeIdx;

        if (trail.length >= 3) {
          const tailPt = trail[0];
          const headPt = trail[trail.length - 1];
          const span = Math.hypot(headPt.x - tailPt.x, headPt.y - tailPt.y);

          if (span > 2) {
            // 1. Halo acuoso exterior difuminado
            if (buildWateryRibbon(ctx, trail, now, 1.38)) {
              const outerGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              outerGrad.addColorStop(0, `rgba(${rgb}, 0)`);
              outerGrad.addColorStop(0.45, `rgba(${rgb}, 0.14)`);
              outerGrad.addColorStop(1, `rgba(${rgb}, 0.28)`);
              ctx.fillStyle = outerGrad;
              ctx.fill();
            }

            // 2. Cuerpo fluido principal continuo (sin puntitos)
            if (buildWateryRibbon(ctx, trail, now, 0.92)) {
              const mainGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              mainGrad.addColorStop(0, `rgba(${rgb}, 0)`);
              mainGrad.addColorStop(0.35, `rgba(${rgb}, 0.26)`);
              mainGrad.addColorStop(1, `rgba(${rgb}, 0.52)`);
              ctx.fillStyle = mainGrad;
              ctx.fill();
            }

            // 3. Reflejo húmedo superior tipo agua/gelatina
            if (buildWateryRibbon(ctx, trail, now, 0.36, -1.2, -1.2)) {
              const sheenGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
              sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0.32)');
              ctx.fillStyle = sheenGrad;
              ctx.fill();
            }
          }
        }
      }

      rafRef.current = window.requestAnimationFrame(render);
    }

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mousedown', handleDown, { passive: true });
    window.addEventListener('mouseup', handleUp, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    rafRef.current = window.requestAnimationFrame(render);

    return () => {
      document.documentElement.classList.remove('has-slime-cursor');
      observer.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('mouseup', handleUp);
      document.removeEventListener('mouseleave', handleLeave);
      window.cancelAnimationFrame(rafRef.current);
    };
  }, [isActive]);

  if (!isActive) return null;

  return (
    <div
      className={`slime-cursor-layer ${visible ? 'is-visible' : ''}`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      />

      <div
        ref={headRef}
        className={`slime-cursor-head ${hovering ? 'is-hover' : ''} ${pressed ? 'is-pressed' : ''}`}
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 32 32"
          fill="none"
          className="slime-cursor-svg"
        >
          <path
            d="M3.8 3.8 Q15.5 7.4 25.2 11.4 Q16.6 14.0 15.0 15.0 Q14.0 16.6 11.4 25.2 Q7.4 15.5 3.8 3.8 Z"
            fill="var(--accent)"
            stroke="rgba(255, 255, 255, 0.94)"
            strokeWidth="2.3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d="M7.5 6.8 Q12.8 8.5 17.4 10.5"
            stroke="rgba(255, 255, 255, 0.62)"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}