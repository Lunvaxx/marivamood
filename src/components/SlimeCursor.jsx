import { useEffect, useRef, useState } from 'react';

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="tab"], [role="menuitem"]';

export default function SlimeCursor({ enabled = true }) {
  const [supported, setSupported] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [hovering, setHovering] = useState(false);

  const headRef = useRef(null);
  const tailRef = useRef(null);
  const targetPos = useRef({ x: -100, y: -100 });
  const tailPos = useRef({ x: -100, y: -100 });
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
      return undefined;
    }

    document.documentElement.classList.add('has-slime-cursor');

    function handleMove(event) {
      const { clientX, clientY } = event;
      targetPos.current = { x: clientX, y: clientY };

      if (headRef.current) {
        headRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
      }

      if (!visible) {
        tailPos.current = { x: clientX, y: clientY };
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
      setVisible(false);
      setPressed(false);
    }

    function handleEnter() {
      setVisible(true);
    }

    function animateTail() {
      const dx = targetPos.current.x - tailPos.current.x;
      const dy = targetPos.current.y - tailPos.current.y;

      tailPos.current.x += dx * 0.24;
      tailPos.current.y += dy * 0.24;

      const speed = Math.hypot(dx, dy);
      const stretch = Math.min(1.45, 1 + speed * 0.015);

      if (tailRef.current) {
        tailRef.current.style.transform = `translate3d(${tailPos.current.x}px, ${tailPos.current.y}px, 0) scale(${stretch})`;
      }

      rafRef.current = window.requestAnimationFrame(animateTail);
    }

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mousedown', handleDown, { passive: true });
    window.addEventListener('mouseup', handleUp, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    document.addEventListener('mouseenter', handleEnter);
    rafRef.current = window.requestAnimationFrame(animateTail);

    return () => {
      document.documentElement.classList.remove('has-slime-cursor');
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('mouseup', handleUp);
      document.removeEventListener('mouseleave', handleLeave);
      document.removeEventListener('mouseenter', handleEnter);
      window.cancelAnimationFrame(rafRef.current);
    };
  }, [isActive, visible]);

  if (!isActive) return null;

  return (
    <div
      className={`slime-cursor-layer ${visible ? 'is-visible' : ''}`}
      aria-hidden="true"
    >
      {/* Gota / estela gelatinosa que sigue el rastro */}
      <div ref={tailRef} className="slime-cursor-tail">
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
          <path
            d="M14 14 C19 16, 26 21, 29 26 C31 29.5, 27.5 32, 24 29.5 C19.5 26, 15.5 19.5, 14 14 Z"
            fill="var(--accent)"
            fillOpacity="0.42"
          />
        </svg>
      </div>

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
            d="M3.5 3.5 L25.5 11.2 Q16.2 13.8 14.8 14.8 Q13.8 16.2 11.2 25.5 Z"
            fill="var(--accent)"
            stroke="rgba(255, 255, 255, 0.92)"
            strokeWidth="2.3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Brillo húmedo superior tipo gelatina */}
          <path
            d="M7.2 6.8 L17.6 10.6"
            stroke="rgba(255, 255, 255, 0.58)"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}