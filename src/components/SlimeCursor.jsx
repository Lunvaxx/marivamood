import { useEffect, useRef, useState } from 'react';

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="tab"], [role="menuitem"]';

const BLOB_SPECS = [
  { lerp: 1.0, baseR: 7.4, wobbleAmp: 0.5, freq: 4.8, phase: 0.0 },
  { lerp: 0.64, baseR: 6.2, wobbleAmp: 1.15, freq: 6.4, phase: 1.2 },
  { lerp: 0.55, baseR: 4.9, wobbleAmp: 1.35, freq: 5.9, phase: 2.5 },
  { lerp: 0.46, baseR: 3.6, wobbleAmp: 1.1, freq: 5.4, phase: 3.8 },
  { lerp: 0.38, baseR: 2.3, wobbleAmp: 0.7, freq: 5.0, phase: 5.1 },
];

export default function SlimeCursor({ enabled = true }) {
  const [supported, setSupported] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [hovering, setHovering] = useState(false);

  const headRef = useRef(null);
  const blobRefs = useRef([]);
  const visibleRef = useRef(false);
  const targetPos = useRef({ x: -100, y: -100 });
  const blobsPos = useRef(BLOB_SPECS.map(() => ({ x: -100, y: -100 })));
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
      return undefined;
    }

    document.documentElement.classList.add('has-slime-cursor');

    function handleMove(event) {
      const { clientX, clientY } = event;
      targetPos.current = { x: clientX, y: clientY };

      if (headRef.current) {
        headRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
      }

      if (!visibleRef.current) {
        const anchorX = clientX + 12;
        const anchorY = clientY + 12;
        blobsPos.current = BLOB_SPECS.map(() => ({ x: anchorX, y: anchorY }));
        visibleRef.current = true;
        setVisible(true);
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
      setVisible(false);
      setPressed(false);
    }

    function animate(now) {
      const t = now * 0.001;
      const anchorX = targetPos.current.x + 12;
      const anchorY = targetPos.current.y + 12;
      const points = blobsPos.current;

      for (let i = 0; i < BLOB_SPECS.length; i += 1) {
        const spec = BLOB_SPECS[i];
        const leader = i === 0 ? { x: anchorX, y: anchorY } : points[i - 1];
        const current = points[i];

        current.x += (leader.x - current.x) * spec.lerp;
        current.y += (leader.y - current.y) * spec.lerp;

        const speed = Math.hypot(leader.x - current.x, leader.y - current.y);
        const organicScale = Math.min(1.35, 0.35 + speed * 0.045);
        const wobbleX = Math.sin(t * spec.freq + spec.phase) * spec.wobbleAmp * organicScale;
        const wobbleY = Math.cos(t * (spec.freq * 0.9) + spec.phase) * spec.wobbleAmp * organicScale;
        const pulseR = spec.baseR + Math.sin(t * 5.2 + spec.phase) * 0.35;

        const circle = blobRefs.current[i];
        if (circle) {
          circle.setAttribute('cx', (current.x + wobbleX).toFixed(2));
          circle.setAttribute('cy', (current.y + wobbleY).toFixed(2));
          circle.setAttribute('r', Math.max(1.2, pulseR).toFixed(2));
        }
      }

      rafRef.current = window.requestAnimationFrame(animate);
    }

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mousedown', handleDown, { passive: true });
    window.addEventListener('mouseup', handleUp, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    rafRef.current = window.requestAnimationFrame(animate);

    return () => {
      document.documentElement.classList.remove('has-slime-cursor');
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
      {/* Estela líquida tipo metaball pegada a la base de la flecha */}
      <svg
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <filter
            id="slime-cursor-goo"
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="100%"
            height="100%"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="4.2" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -9"
              result="goo"
            />
          </filter>
        </defs>

        <g filter="url(#slime-cursor-goo)" opacity="0.72">
          {BLOB_SPECS.map((spec, idx) => (
            <circle
              key={idx}
              ref={(el) => {
                blobRefs.current[idx] = el;
              }}
              cx="-100"
              cy="-100"
              r={spec.baseR}
              fill="var(--accent)"
            />
          ))}
        </g>
      </svg>

      {/* Cabeza del cursor Slime en forma de flecha redondeada */}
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
            stroke="rgba(255, 255, 255,