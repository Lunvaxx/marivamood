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

function buildRearBridge(trail, cur, now) {
  const last = trail[trail.length - 1];
  const prev = trail.length >= 2 ? trail[trail.length - 2] : last;

  // Punto oculto bajo el centro sólido de la flecha y guía alineada con la muesca trasera
  const p3 = { x: cur.x + 12.2, y: cur.y + 12.2 };
  const p2 = { x: cur.x + 21.5, y: cur.y + 21.5 };

  const segDx = last.x - prev.x;
  const segDy = last.y - prev.y;
  const segLen = Math.hypot(segDx, segDy);
  const distToNotch = Math.hypot(p2.x - last.x, p2.y - last.y);
  const handle = Math.min(14, distToNotch * 0.45);

  const p1 =
    segLen > 0.5
      ? {
          x: last.x + (segDx / segLen) * handle,
          y: last.y + (segDy / segLen) * handle,
        }
      : {
          x: (last.x + p2.x) * 0.5,
          y: (last.y + p2.y) * 0.5,
        };

  const bridge = [];
  const steps = 5;
  for (let s = 1; s <= steps; s += 1) {
    const t = s / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * last.x +
      3 * mt * mt * t * p1.x +
      3 * mt * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      mt * mt * mt * last.y +
      3 * mt * mt * t * p1.y +
      3 * mt * t * t * p2.y +
      t * t * t * p3.y;

    bridge.push({
      x,
      y,
      born: now,
      // Se estrecha al entrar en la muesca para quedar 100% cubierto por la flecha
      baseRadius: last.baseRadius * (1 - t * 0.52),
      phase: 0,
      locked: true,
    });
  }

  return bridge;
}

function traceViscousPath(ctx, points, now, widthScale, offsetX = 0, offsetY = 0) {
  if (points.length < 3) return false;

  const left = [];
  const right = [];
  const lastIdx = points.length - 1;
  let tailHalfW = 1;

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

    const envelope = p.locked
      ? (0.3 + 0.7 * Math.pow(posRatio, 0.7)) * Math.pow(ageRatio, 0.65)
      : (0.26 + 0.74 * Math.pow(posRatio, 0.75)) * Math.pow(ageRatio, 0.65);

    const tensionWave = p.locked
      ? 1
      : 1 + 0.3 * Math.sin(posRatio * 13 - now * 0.0085 + p.phase);

    const halfW = Math.max(0.25, p.baseRadius * widthScale * envelope * tensionWave);
    if (i === 0) tailHalfW = halfW;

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
  ctx.lineTo(lastLeft.x, lastLeft.y);
  ctx.lineTo(lastRight.x, lastRight.y);

  for (let i = right.length - 2; i >= 1; i -= 1) {
    const midX = (right[i].x + right[i - 1].x) * 0.5;
    const midY = (right[i].y + right[i - 1].y) * 0.5;
    ctx.quadraticCurveTo(right[i].x, right[i].y, midX, midY);
  }

  ctx.lineTo(right[0].x, right[0].y);

  // Remate redondeado en gota en la punta de la cola
  const tail = points[0];
  const afterTail = points[1];
  const bdx = tail.x - afterTail.x;
  const bdy = tail.y - afterTail.y;
  const blen = Math.hypot(bdx, bdy) || 1;
  const backCapX = tail.x + offsetX + (bdx / blen) * tailHalfW * 1.35;
  const backCapY = tail.y + offsetY + (bdy / blen) * tailHalfW * 1.35;

  ctx.quadraticCurveTo(backCapX, backCapY, left[0].x, left[0].y);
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
  const cursorPosRef = useRef({ x: -100, y: -100 });
  const lastRearRef = useRef(null);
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

      cursorPosRef.current = { x: clientX, y: clientY };

      if (headRef.current) {
        headRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
      }

      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }

      // Salida situada justo detrás de las alas posteriores de la flecha
      const rx = clientX + 21;
      const ry = clientY + 21;
      const prev = lastRearRef.current;

      if (prev) {
        const dx = rx - prev.x;
        const dy = ry - prev.y;
        const dist = Math.hypot(dx, dy);

        if (dist >= 2.5) {
          const perpX = -dy / dist;
          const perpY = dx / dist;
          const steps = Math.min(5, Math.max(1, Math.floor(dist / 8)));

          for (let s = 1; s <= steps; s += 1) {
            const frac = s / steps;
            const px = prev.x + dx * frac;
            const py = prev.y + dy * frac;
            const sway = Math.sin(now * 0.014 + s * 0.8) * Math.min(13, dist * 0.32);

            trailRef.current.push({
              x: px,
              y: py,
              vx: perpX * sway,
              vy: perpY * sway,
              born: now,
              baseRadius: Math.min(6.2, 4.4 + dist * 0.026),
              phase: now * 0.006 + s * 0.5,
              hasBubble: s === steps && dist > 16 && Math.random() < 0.35,
            });
          }
          lastRearRef.current = { x: rx, y: ry };
        }
      } else {
        lastRearRef.current = { x: rx, y: ry };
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
      lastRearRef.current = null;
      trailRef.current = [];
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
        const cur = cursorPosRef.current;
        const rearTarget = { x: cur.x + 21, y: cur.y + 21 };

        let writeIdx = 0;
        for (let i = 0; i < trail.length; i += 1) {
          const pt = trail[i];
          if (now - pt.born < TRAIL_LIFETIME_MS) {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 0.85;
            pt.vy *= 0.85;

            const ahead = i + 1 < trail.length ? trail[i + 1] : rearTarget;
            pt.x += (ahead.x - pt.x) * 0.055;
            pt.y += (ahead.y - pt.y) * 0.055;

            trail[writeIdx] = pt;
            writeIdx += 1;
          }
        }
        trail.length = writeIdx;

        if (trail.length >= 1) {
          const bridge = buildRearBridge(trail, cur, now);
          const renderPoints = [...trail, ...bridge];
          const tailPt = renderPoints[0];
          const headPt = renderPoints[renderPoints.length - 1];
          const span = Math.hypot(headPt.x - tailPt.x, headPt.y - tailPt.y);

          if (span > 8) {
            // 1. Sombra de volumen
            if (traceViscousPath(ctx, renderPoints, now, 1.02, 2, 3)) {
              const shadowGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              shadowGrad.addColorStop(0, 'rgba(8, 6, 18, 0)');
              shadowGrad.addColorStop(0.5, 'rgba(8, 6, 18, 0.16)');
              shadowGrad.addColorStop(1, 'rgba(8, 6, 18, 0.28)');
              ctx.fillStyle = shadowGrad;
              ctx.fill();
            }

            // 2. Cuerpo viscoso + borde de tensión superficial
            if (traceViscousPath(ctx, renderPoints, now, 1.0)) {
              const bodyGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              bodyGrad.addColorStop(0, `rgba(${rgb}, 0.14)`);
              bodyGrad.addColorStop(0.35, `rgba(${rgb}, 0.56)`);
              bodyGrad.addColorStop(1, `rgba(${rgb}, 0.84)`);
              ctx.fillStyle = bodyGrad;
              ctx.fill();

              const rimGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
              rimGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
              rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
              ctx.strokeStyle = rimGrad;
              ctx.lineWidth = 1.25;
              ctx.stroke();
            }

            // 3. Reflejo húmedo superior
            if (traceViscousPath(ctx, renderPoints, now, 0.34, -1.3, -1.3)) {
              const glossGrad = ctx.createLinearGradient(
                tailPt.x,
                tailPt.y,
                headPt.x,
                headPt.y
              );
              glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              glossGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.26)');
              glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.55)');
              ctx.fillStyle = glossGrad;
              ctx.fill();
            }

            // 4. Microburbujas atrapadas en el gel
            for (let i = 1; i < trail.length; i += 1) {
              const pt = trail[i];
              if (!pt.hasBubble) continue;
              const life = 1 - (now - pt.born) / TRAIL_LIFETIME_MS;
              if (life <= 0.15) continue;

              const r = 1.55 * life;
              ctx.beginPath();
              ctx.arc(pt.x - 0.8, pt.y - 0.8, r, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255, 255, 255, ${(0.45 * life).toFixed(3)})`;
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
          zIndex: 1,
        }}
      />

      <div
        ref={headRef}
        style={{ zIndex: 2 }}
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