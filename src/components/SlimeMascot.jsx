import { useEffect, useRef, useState } from 'react';
import { SlimeFigure } from './SlimeMascot.jsx';

const ROAM_QUOTES = [
  'Dando una vuelta por la cabaña…',
  '¡Qué calentita está la fogata!',
  '¿Apuntamos una peli nueva?',
  '¡Boing! Qué buen paseo.',
  'Siempre vigilando vuestra lista.',
];

const DROP_QUOTES = [
  '¡Wiii, qué paseo por los aires!',
  '¡Boing! Aquí me quedo un ratito.',
  '¡Qué buenas vistas desde aquí!',
  '¡Aterrizaje gelatinoso!',
];

export default function RoamingSlime({
  enabled = true,
  palette,
  mood = 'happy',
  accessory = 'none',
  onInteract,
}) {
  const actorRef = useRef(null);
  const bubbleTimerRef = useRef(0);

  const pointerRef = useRef({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 500,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 350,
    active: false,
  });

  const simRef = useRef({
    initialized: false,
    posX: 300,
    posY: 320,
    targetX: 200,
    targetY: 380,
    pauseUntil: 0,
    stepPhase: 0,
    watchingCursor: false,
    nextGazeSwitch: 0,
    lastGazeSync: 0,
    // Física de agarre y estiramiento
    isDragging: false,
    hasDragged: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    grabOffsetX: 36,
    grabOffsetY: 26,
    velX: 0,
    velY: 0,
    stretchX: 1,
    stretchY: 1,
    tiltDeg: 0,
    reboundStart: 0,
  });

  const [facingLeft, setFacingLeft] = useState(false);
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 });
  const [bubbleText, setBubbleText] = useState('');
  const [squish, setSquish] = useState(false);
  const [isGrabbed, setIsGrabbed] = useState(false);

  function showTimedBubble(text, ms = 2600) {
    setBubbleText(text);
    window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText('');
    }, ms);
  }

  // Seguimiento pasivo del cursor cuando pasea libre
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

  // Bucle principal: paseo 2D + estiramiento al arrastrar + rebote al soltar
  useEffect(() => {
    if (!enabled) return undefined;

    const s = simRef.current;
    if (!s.initialized) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      s.posX = Math.max(48, Math.min(vw - 110, vw * 0.74));
      s.posY = Math.max(120, Math.min(vh - 110, vh * 0.56));
      s.targetX = Math.max(48, Math.min(vw - 110, vw * 0.28));
      s.targetY = Math.max(120, Math.min(vh - 110, vh * 0.68));
      s.nextGazeSwitch = performance.now() + 3500;
      s.initialized = true;
    }

    let lastTime = performance.now();
    let rafId = 0;

    function pickNewDestination(now) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const minX = 44;
      const maxX = Math.max(minX + 80, w - 104);
      const minY = 104;
      const maxY = Math.max(minY + 100, h - 96);

      const shortStep = Math.random() < 0.45;
      if (shortStep) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 55 + Math.random() * 115;
        s.targetX = Math.max(minX, Math.min(maxX, s.posX + Math.cos(angle) * dist));
        s.targetY = Math.max(minY, Math.min(maxY, s.posY + Math.sin(angle) * dist));
      } else {
        s.targetX = minX + Math.random() * (maxX - minX);
        s.targetY = minY + Math.random() * (maxY - minY);
      }

      s.pauseUntil = now + 900 + Math.random() * 2100;
    }

    function step(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let bounceY = 0;
      let stepSquashX = 1;
      let stepSquashY = 1;
      let tiltDeg = 0;

      if (s.isDragging) {
        // Amortiguar velocidad para que al detener la mano quede colgando verticalmente
        s.velX *= 0.85;
        s.velY *= 0.85;

        const speed = Math.hypot(s.velX, s.velY);
        const extraStretch = Math.min(0.26, speed * 0.013);
        const targetStretchY = 1.24 + extraStretch;
        const targetStretchX = 1 / Math.sqrt(targetStretchY);
        const targetTilt = Math.max(-22, Math.min(22, -s.velX * 0.95));

        s.stretchX += (targetStretchX - s.stretchX) * 0.25;
        s.stretchY += (targetStretchY - s.stretchY) * 0.25;
        s.tiltDeg += (targetTilt - s.tiltDeg) * 0.22;

        bounceY = 12;
        stepSquashX = s.stretchX;
        stepSquashY = s.stretchY;
        tiltDeg = s.tiltDeg;
      } else {
        // Recuperación tras soltarlo
        s.stretchX += (1 - s.stretchX) * 0.25;
        s.stretchY += (1 - s.stretchY) * 0.25;
        s.tiltDeg += (0 - s.tiltDeg) * 0.25;

        let reboundX = 1;
        let reboundY = 1;
        if (s.reboundStart > 0) {
          const elapsed = (now - s.reboundStart) / 1000;
          if (elapsed < 0.78) {
            const jellyWave = -Math.sin(elapsed * 20) * Math.exp(-elapsed * 5.2) * 0.34;
            reboundY = 1 + jellyWave;
            reboundX = 1 / Math.sqrt(Math.max(0.55, reboundY));
          } else {
            s.reboundStart = 0;
          }
        }

        // Alternar de vez en cuando si mira al cursor o va a su aire
        if (now >= s.nextGazeSwitch) {
          s.watchingCursor = pointerRef.current.active && Math.random() < 0.42;
          s.nextGazeSwitch =
            now + (s.watchingCursor ? 3200 + Math.random() * 2400 : 4500 + Math.random() * 5500);
          if (!s.watchingCursor) {
            setLookOffset({ x: 0, y: 0 });
          }
        }

        if (now >= s.pauseUntil) {
          const dx = s.targetX - s.posX;
          const dy = s.targetY - s.posY;
          const dist = Math.hypot(dx, dy);

          if (dist < 8) {
            pickNewDestination(now);
          } else {
            const dirX = dx / dist;
            const dirY = dy / dist;
            if (Math.abs(dx) > 4) {
              setFacingLeft(dx < 0);
            }

            s.stepPhase += dt * 8.4;
            const hopWave = Math.abs(Math.sin(s.stepPhase));
            const stepSpeed = 24 + hopWave * 28;

            s.posX += dirX * stepSpeed * dt;
            s.posY += dirY * stepSpeed * dt;

            bounceY = hopWave * 7.5;
            stepSquashX = (1 + (0.5 - hopWave) * 0.09) * reboundX * s.stretchX;
            stepSquashY = (1 - (0.5 - hopWave) * 0.09) * reboundY * s.stretchY;
            tiltDeg = Math.sin(s.stepPhase) * 3.2 + s.tiltDeg;
          }
        } else {
          const idleWave = Math.sin(now * 0.0032);
          stepSquashX = (1 + idleWave * 0.025) * reboundX * s.stretchX;
          stepSquashY = (1 - idleWave * 0.025) * reboundY * s.stretchY;
          tiltDeg = s.tiltDeg;
        }

        if (s.watchingCursor && now - s.lastGazeSync > 75) {
          s.lastGazeSync = now;
          const centerX = s.posX + 36;
          const centerY = s.posY + 36;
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
      }

      // Profundidad según altura en pantalla
      const h = Math.max(300, window.innerHeight);
      const depthRatio = Math.max(0, Math.min(1, (s.posY - 100) / (h - 180)));
      const depthScale = 0.78 + depthRatio * 0.38;

      const finalScaleX = depthScale * stepSquashX;
      const finalScaleY = depthScale * stepSquashY;

      if (actorRef.current) {
        actorRef.current.style.transform = `translate3d(${s.posX.toFixed(1)}px, ${(s.posY - bounceY).toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${finalScaleX.toFixed(3)}, ${finalScaleY.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(step);
    }

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(bubbleTimerRef.current);
    };
  }, [enabled]);

  if (!enabled) return null;

  function triggerTapPet() {
    setSquish(true);
    window.setTimeout(() => setSquish(false), 300);

    const result = onInteract ? onInteract() : null;
    if (result?.awardedToday) {
      showTimedBubble('¡Mimo diario recibido! +10 monedas ✨', 2800);
    } else {
      const quote = ROAM_QUOTES[Math.floor(Math.random() * ROAM_QUOTES.length)];
      showTimedBubble(quote, 2500);
    }
  }

  function handlePointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const s = simRef.current;
    s.isDragging = true;
    s.hasDragged = false;
    s.pointerId = e.pointerId;
    s.startClientX = e.clientX;
    s.startClientY = e.clientY;
    s.grabOffsetX = e.clientX - s.posX;
    s.grabOffsetY = e.clientY - s.posY;
    s.velX = 0;
    s.velY = 0;
    s.reboundStart = 0;

    setIsGrabbed(true);
    setBubbleText('');
  }

  function handlePointerMove(e) {
    const s = simRef.current;
    if (!s.isDragging || s.pointerId !== e.pointerId) return;

    pointerRef.current.x = e.clientX;
    pointerRef.current.y = e.clientY;
    pointerRef.current.active = true;

    if (!s.hasDragged && Math.hypot(e.clientX - s.startClientX, e.clientY - s.startClientY) > 6) {
      s.hasDragged = true;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const nextX = Math.max(20, Math.min(w - 92, e.clientX - s.grabOffsetX));
    const nextY = Math.max(74, Math.min(h - 88, e.clientY - s.grabOffsetY));

    const dx = nextX - s.posX;
    const dy = nextY - s.posY;

    s.velX = s.velX * 0.55 + dx * 0.45;
    s.velY = s.velY * 0.55 + dy * 0.45;
    s.posX = nextX;
    s.posY = nextY;

    if (Math.abs(dx) > 1.5) {
      setFacingLeft(dx < 0);
    }
  }

  function handlePointerUp(e) {
    const s = simRef.current;
    if (!s.isDragging || s.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasDragged = s.hasDragged;
    s.isDragging = false;
    s.pointerId = null;
    setIsGrabbed(false);

    if (!wasDragged) {
      triggerTapPet();
      return;
    }

    // Rebote gelatinoso al soltarlo en su nueva posición
    s.reboundStart = performance.now();
    s.targetX = s.posX;
    s.targetY = s.posY;
    s.pauseUntil = performance.now() + 2800;

    const quote = DROP_QUOTES[Math.floor(Math.random() * DROP_QUOTES.length)];
    showTimedBubble(quote, 2200);
  }

  return (
    <div className="roaming-slime-track" aria-hidden="true">
      <div ref={actorRef} className="roaming-slime-actor">
        {bubbleText && <div className="roaming-slime-bubble">{bubbleText}</div>}
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          title="Arrastra para mover al Slime o haz clic para mimarlo (+10 monedas al día)"
          className={`slime-btn slime-grab-btn ${squish ? 'is-squishing' : ''}`}
          style={{
            background: 'transparent',
            border: 'none',
            padding: 0,
            boxShadow: 'none',
            appearance: 'none',
            WebkitAppearance: 'none',
            outline: 'none',
            cursor: isGrabbed ? 'grabbing' : 'grab',
            pointerEvents: 'auto',
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          <SlimeFigure
            palette={palette}
            mood={mood}
            size={72}
            accessory={accessory}
            flipX={facingLeft}
            isGrabbed={isGrabbed}
            lookOffset={lookOffset}
          />
        </button>
      </div>
    </div>
  );
}