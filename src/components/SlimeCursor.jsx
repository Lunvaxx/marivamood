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
    return `${match[0]}, ${match[1]},${match[2]}`;
  }
  return '182, 138, 255';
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

    // Se estrecha al meterse bajo la muesca trasera de la flecha y acaba en gota en la cola
    const envelope = (0.24 + 0.76 * Math.pow(posRatio, 0.72)) * Math.pow(ageRatio, 0.65);
    const tensionWave = p.locked
      ? 1
      : 1 + 0.28 * Math.sin(posRatio * 12 - now * 0.0085 + p.phase);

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

  // Cierre limpio oculto bajo la muesca trasera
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
  const lastSpawnRef = useRef(null);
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
        headRef.current.style.transform = `translate3d(${clientX}px,${clientY}px, 0)`;
      }

      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }

      // Boca trasera entre las dos alas posteriores de la flecha (+18.5, +18.5)
      const rx = clientX + 18.5;
      const ry = clientY + 18.5;
      const prev = lastSpawnRef.current;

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
            const sway = Math.sin(now * 0.014 + s * 0.8) * Math.min(12, dist * 0.3);

            trailRef.current.push({
              x: px,
              y: py,
              vx: perpX * sway,
              vy: perpY * sway,
              born: now,
              baseRadius: Math.min(5.8, 4.1 + dist * 0.025),
              phase: now * 0.006 + s * 0.5,
              hasBubble: s === steps && dist > 16 && Math.random() < 0.35,
            });
          }
          lastSpawnRef.current = { x: rx, y: ry };
        }
      } else {
        lastSpawnRef.current = { x: rx, y: ry };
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
      lastSpawnRef.current = null;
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

        // Salida entre las alas (+18.5, +18.5) y anclaje oculto bajo la muesca (+14.2, +14.2)
        const rearMouth = {
          x: cur.x + 18.5,
          y: cur.y + 18.5,
          born: now,
          baseRadius: 3.9,
          phase: 0,
          locked: true,
        };
        const hiddenNotch = {
          x: cur.x + 14.2,
          y: cur.y + 14.2,
          born: now,
          baseRadius: 2.4,
          phase: 0,
          locked: true,
        };

        let writeIdx = 0;
        for (let i = 0; i < trail.length; i += 1) {
          const pt = trail[i];
          if (now - pt.born < TRAIL_LIFETIME_MS) {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 0.85;
            pt.vy *= 0.85;

            const ahead = i + 1 < trail.length ? trail[i + 1] : rearMouth;
            pt.x += (ahead.x - pt.x) * 0.055;
            pt.y += (ahead.y - pt.y) * 0.055;

            trail[writeIdx] = pt;
            writeIdx += 1;
          }
        }
        trail.length = writeIdx;

        if (trail.length >= 1) {
          const renderPoints = [...trail, rearMouth, hiddenNotch];
          const tailPt = renderPoints[0];
          const headPt = hiddenNotch;
          const span = Math.hypot(headPt.x - tailPt.x, headPt.y - tailPt.y);

          if (span > 6) {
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
              bodyGrad.addColorStop(0, `rgba(${rgb}, 0.14)`); bodyGrad.addColorStop(0.35, `rgba(${rgb}, 0.56)`);
              bodyGrad.addColorStop(1, `rgba