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
  const pointerRef = useRef({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 500,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 350,
    active: false,
  });

  const [facingLeft, setFacingLeft] = useState(false);
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 });
  const [bubbleText, setBubbleText] = useState('');
  const [squish, setSquish] = useState(false);

  // Seguimiento pasivo del cursor
  useEffect(() => {
    if (!enabled) return undefined;

    function handlePointerMove(e) {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [enabled]);

  // Movimiento 2D dando pasitos por toda la pantalla + mirada intermitente al cursor
  useEffect(() => {
    if (!enabled) return undefined;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let posX = Math.max(48, Math.min(vw - 110, vw * 0.74));
    let posY = Math.max(120, Math.min(vh - 110, vh * 0.56));
    let targetX = Math.max(48, Math.min(vw - 110, vw * 0.28));
    let targetY = Math.max(120, Math.min(vh - 110, vh * 0.68));

    let pauseUntil = 0;
    let stepPhase = 0;
    let watchingCursor = false;
    let nextGazeSwitch = performance.now() + 3500;
    let lastGazeSync = 0;
    let lastTime = performance.now();
    let rafId = 0;

    function pickNewDestination(now) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const minX = 44;
      const maxX = Math.max(minX + 80, w - 104);
      const minY = 104;
      const maxY = Math.max(minY + 100, h - 96);

      // Mezcla paseos cortos (pasitos cerca) y trayectos largos por toda la pantalla
      const shortStep = Math.random() < 0.45;
      if (shortStep) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 55 + Math.random() * 115;
        targetX = Math.max(minX, Math.min(maxX, posX + Math.cos(angle) * dist));
        targetY = Math.max(minY, Math.min(maxY, posY + Math.sin(angle) * dist));
      } else {
        targetX = minX + Math.random() * (maxX - minX);
        targetY = minY + Math.random() * (maxY - minY);
      }

      pauseUntil = now + 900 + Math.random() * 2100;
    }

    function step(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Alternar de vez en cuando si mira al cursor o va a su aire
      if (now >= nextGazeSwitch) {
        watchingCursor = pointerRef.current.active && Math.random() < 0.42;
        nextGazeSwitch = now + (watchingCursor ? 3200 + Math.random() * 2400 : 4500 + Math.random() * 5500);
        if (!watchingCursor) {
          setLookOffset({ x: 0, y: 0 });
        }
      }

      let bounceY = 0;
      let stepSquashX = 1;
      let stepSquashY = 1;
      let tiltDeg = 0;

      if (now >= pauseUntil) {
        const dx = targetX - posX;
        const dy = targetY - posY;
        const dist = Math.hypot(dx, dy);

        if (dist < 8) {
          pickNewDestination(now);
        } else {
          const dirX = dx / dist;
          const dirY = dy / dist;
          if (Math.abs(dx) > 4) {
            setFacingLeft(dx < 0);
          }

          // Velocidad modulada por ritmo de pasitos (acelera en el salto y frena al apoyar)
          stepPhase += dt * 8.4;
          const hopWave = Math.abs(Math.sin(stepPhase));
          const stepSpeed = 24 + hopWave * 28;

          posX += dirX * stepSpeed * dt;
          posY += dirY * stepSpeed * dt;

          bounceY = hopWave * 7.5;
          stepSquashX = 1 + (0.5 - hopWave) * 0.09;
          stepSquashY = 1 - (0.5 - hopWave) * 0.09;
          tiltDeg = Math.sin(stepPhase) * 3.2;
        }
      } else {
        // Respiración suave mientras descansa en su sitio
        const idleWave = Math.sin(now * 0.0032);
        stepSquashX = 1 + idleWave * 0.025;
        stepSquashY = 1 - idleWave * 0.025;
      }

      // Profundidad: más arriba = un poco más lejos (0.76x), más abajo = más cerca (1.16x)
      const h = Math.max(300, window.innerHeight);
      const depthRatio = Math.max(0, Math.min(1, (posY - 100) / (h - 180)));
      const depthScale = 0.76 + depthRatio * 0.4;

      const finalScaleX = depthScale * stepSquashX;
      const finalScaleY = depthScale * stepSquashY;

      if (actorRef.current) {
        actorRef.current.style.transform = `translate3d(${posX.toFixed(1)}px, ${(posY - bounceY).toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${finalScaleX.toFixed(3)}, ${finalScaleY.toFixed(3)})`;
      }

      // Si está en modo curioso, orientar los ojitos hacia el cursor
      if (watchingCursor && now - lastGazeSync > 75) {
        lastGazeSync = now;
        const centerX = posX + 36;
        const centerY = posY + 36;
        const vx = pointerRef.current.x - centerX;
        const vy = pointerRef.current.y - centerY;
        const vDist = Math.hypot(vx, vy) || 1;
        const strength = Math.min(1, vDist / 180);

        setLookOffset({
          x: (vx / vDist) * 3.6 * strength,
          y: (vy / vDist) * 2.8 * strength,
        });

        if (Math.abs(vx) > 28) {
          setFacingLeft(vx < 0);
        }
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

    const result = onInteract ? onInteract() : null;
    if (result?.awardedToday) {
      setBubbleText('¡Mimo diario recibido! +10 monedas ✨');
    } else {
      const quote = ROAM_QUOTES[Math.floor(Math.random() * ROAM_QUOTES.length)];
      setBubbleText(quote);
    }

    window.setTimeout(() => setBubbleText(''), 2800);
  }

  return (
    <div className="roaming-slime-track" aria-hidden="true">
      <div ref={actorRef} className="roaming-slime-actor">
        {bubbleText && <div className="roaming-slime-bubble">{bubbleText}</div>}
        <button
          type="button"
          onClick={handleClick}
          title="Mimar al Slime (+10 monedas una vez al día)"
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
            size={72}
            accessory={accessory}
            flipX={facingLeft}
            lookOffset={lookOffset}
          />
        </button>
      </div>
    </div>
  );
}