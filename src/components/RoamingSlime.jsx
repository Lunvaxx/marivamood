import { useEffect, useRef, useState } from 'react';
import { SlimeFigure } from './SlimeMascot.jsx';

const ROAM_QUOTES = [
  'Dando una vuelta por la cabaña…',
  '¡Qué calentita está la fogata!',
  '¿Apuntamos una peli nueva?',
  '¡Boing! Qué buen paseo.',
  'Siempre vigilando vuestra lista.',
];

export default function RoamingSlime({
  enabled = true,
  palette,
  mood = 'happy',
  accessory = 'none',
  onInteract,
}) {
  const actorRef = useRef(null);
  const [facingLeft, setFacingLeft] = useState(false);
  const [bubbleText, setBubbleText] = useState('');
  const [squish, setSquish] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;

    let posX = Math.max(40, Math.min(window.innerWidth - 120, window.innerWidth * 0.22));
    let targetX = Math.min(window.innerWidth - 120, window.innerWidth * 0.68);
    let pauseUntil = 0;
    let hopPhase = 0;
    let lastTime = performance.now();
    let rafId = 0;

    function pickNewDestination(now) {
      const margin = 48;
      const maxX = Math.max(margin + 60, window.innerWidth - 110);
      targetX = margin + Math.random() * (maxX - margin);
      pauseUntil = now + 1200 + Math.random() * 2400;
    }

    function step(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let bounceY = 0;
      let scaleX = 1;
      let scaleY = 1;

      if (now >= pauseUntil) {
        const diff = targetX - posX;
        if (Math.abs(diff) < 6) {
          pickNewDestination(now);
        } else {
          const dir = diff > 0 ? 1 : -1;
          setFacingLeft(dir < 0);
          posX += dir * 34 * dt;
          hopPhase += dt * 7.2;

          const wave = Math.abs(Math.sin(hopPhase));
          bounceY = wave * 7;
          scaleX = 1 + (0.5 - wave) * 0.08;
          scaleY = 1 - (0.5 - wave) * 0.08;
        }
      } else {
        // Respiración tranquila mientras descansa
        const idleWave = Math.sin(now * 0.003);
        scaleX = 1 + idleWave * 0.025;
        scaleY = 1 - idleWave * 0.025;
      }

      if (actorRef.current) {
        actorRef.current.style.transform = `translate3d(${posX.toFixed(1)}px, ${(-bounceY).toFixed(1)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(step);
    }

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled]);

  if (!enabled) return null;

  function handleClick() {
    setSquish(true);
    window.setTimeout(() => setSquish(false), 300);
    const quote = ROAM_QUOTES[Math.floor(Math.random() * ROAM_QUOTES.length)];
    setBubbleText(quote);
    window.setTimeout(() => setBubbleText(''), 2600);
    if (onInteract) onInteract();
  }

  return (
    <div className="roaming-slime-track" aria-hidden="true">
      <div ref={actorRef} className="roaming-slime-actor">
        {bubbleText && <div className="roaming-slime-bubble">{bubbleText}</div>}
        <button
          type="button"
          onClick={handleClick}
          title="Mimar al Slime paseante"
          className={`slime-btn ${squish ? 'is-squishing' : ''}`}
          style={{
            background: 'transparent',
            border: 'none',
            padding: 0,
            boxShadow: 'none',
            appearance: 'none',
            WebkitAppearance: 'none',
            outline: 'none',
            cursor: 'pointer',
            pointerEvents: 'auto',
          }}
        >
          <SlimeFigure
            palette={palette}
            mood={mood}
            size={68}
            accessory={accessory}
            flipX={facingLeft}
          />
        </button>
      </div>
    </div>
  );
}