import { useEffect, useRef, useState } from 'react';

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="tab"], [role="menuitem"]';

const TRAIL_LIFETIME_MS = 165;
const DROPLET_LIFETIME_MS = 210;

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
  const dropletsRef = useRef([]);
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
      dropletsRef.current = [];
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

      // Punto de origen dentro de la muesca interior de la flecha
      const ax = clientX + 11;
      const ay = clientY + 11;
      const prev = lastAnchorRef.current;

      if (prev) {
        const dx = ax - prev.x;
        const dy = ay - prev.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.8) {
          const nx = -dy / dist;
          const ny = dx / dist;
          const steps = Math.min(6, Math.max(1, Math.floor(dist / 6)));

          for (let s = 1; s <= steps; s += 1) {
            const frac = s / steps;
            const px = prev.x + dx * frac;
            const py = prev.y + dy * frac;
            const swirl = Math.sin(now * 0.022 + s * 0.9) * Math.min(28, dist * 0.85);

            trailRef.current.push({
              x: px,
              y: py,
              vx: nx * swirl,
              vy: ny * swirl,
              born: now,
              radius: Math.min(6.4, 3.8 + dist * 0.045),
            });
          }

          // Microgotas sutiles cuando el movimiento es rápido
          if (dist > 14 && dropletsRef.current.length < 14 && Math.random() < 0.45) {
            const side = Math.random() < 0.5 ? 1 : -1;
            const spread = 18 + Math.random() * 26;
            dropletsRef.current.push({
              x: ax + nx * side * 3,
              y: ay + ny * side * 3,
              vx: nx * side * spread - dx * 0.45,
              vy: ny * side * spread - dy * 0.45,
              born: now,
              radius: 1.5 + Math.random() * 1.6,
            });
          }
        }
      } else {
        trailRef.current.push({
          x: ax,
          y: ay,
          vx: 0,
          vy: 0,
          born: now,
          radius: 4.5,
        });
      }

      lastAnchorRef.current = { x: ax, y: ay };
      if (trailRef.current.length > 48) {
        trailRef.current.splice(0, trailRef.current.length - 48);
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
        const droplets = dropletsRef.current;

        // Actualizar y filtrar nodos del rastro fluido
        let writeIdx = 0;
        for (let i = 0; i < trail.length; i += 1) {
          const pt = trail[i];
          const age = now - pt.born;
          if (age < TRAIL_LIFETIME_MS) {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 0.9;
            pt.vy *= 0.9;
            trail[writeIdx] = pt;
            writeIdx += 1;
          }
        }
        trail.length = writeIdx;

        // Dibujar estela líquida continua con grosor y transparencia degradados
        if (trail.length >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          for (let i = 1; i < trail.length; i += 1) {
            const p0 = trail[i - 1];
            const p1 = trail[i];
            const life = 1 - (now - p1.born) / TRAIL_LIFETIME_MS;
            const eased = Math.max(0, life * life);

            // Capa exterior translúcida de fluido
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.strokeStyle = `rgba(${rgb}, ${(eased * 0.46).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.8, p1.radius * 2 * eased);
            ctx.stroke();

            // Brillo húmedo interior
            if (eased > 0.35) {
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.strokeStyle = `rgba(255, 255, 255, ${(eased * 0.24).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.5, p1.radius * 0.65 * eased);
              ctx.stroke();
            }
          }
        }

        // Dibujar y disolver microgotas
        let dropIdx = 0;
        for (let i = 0; i < droplets.length; i += 1) {
          const d = droplets[i];
          const age = now - d.born;
          if (age < DROPLET_LIFETIME_MS) {
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.vx *= 0.92;
            d.vy *= 0.92;

            const life = 1 - age / DROPLET_LIFETIME_MS;
            const r = Math.max(0.3, d.radius * life);

            ctx.beginPath();
            ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${rgb}, ${(life * 0.5).toFixed(3)})`;
            ctx.fill();

            droplets[dropIdx] = d;
            dropIdx += 1;
          }
        }
        droplets.length = dropIdx;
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