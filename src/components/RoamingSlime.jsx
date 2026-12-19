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

const CROWN_X = 38;
const CROWN_Y = 20;

export default function RoamingSlime({
  enabled = true,
  followCursor = true,
  palette,
  mood = 'happy',
  accessory = 'none',
  onInteract,
}) {
  const actorRef = useRef(null);
  const bubbleTimerRef = useRef(0);
  const onInteractRef = useRef(onInteract);
  const followCursorRef = useRef(followCursor);

  useEffect(() => {
    onInteractRef.current = onInteract;
  }, [onInteract]);

  useEffect(() => {
    followCursorRef.current = followCursor;
  }, [followCursor]);

  const pointerRef = useRef({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 500,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 350,
    lastMovedAt: 0,
  });

  const simRef = useRef({
    initialized: false,
    posX: 300,
    posY: 320,
    targetX: 200,
    targetY: 380,
    pauseUntil: 0,
    stepPhase: 0,
    curiousUntil: 0,
    followUntil: 0,
    waitForNewMove: false,
    nextCuriousRoll: 0,
    lastGazeSync: 0,
    currentLookX: 0,
    currentLookY: 0,
    currentDepthScale: 1,
    // Física de agarre y estiramiento
    isDragging: false,
    hasDragged: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    grabOffsetX: CROWN_X,
    grabOffsetY: CROWN_Y,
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

  function showTimedBubble(text, ms = 2400) {
    setBubbleText(text);
    window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText('');
    }, ms);
  }

  useEffect(() => {
    if (!enabled) return undefined;

    function handleGlobalPointerMove(e) {
      const now = performance.now();
      const prevX = pointerRef.current.x;
      const prevY = pointerRef.current.y;
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.lastMovedAt = now;

      const s = simRef.current;
      s.curiousUntil = Math.max(s.curiousUntil, now + 3000);

      // Si lo acabas de soltar en un sitio, espera a que muevas el ratón un poco antes de volver a seguirte
      if (s.waitForNewMove && Math.hypot(e.clientX - prevX, e.clientY - prevY) > 14) {
        s.waitForNewMove = false;
        s.pauseUntil = 0;
      }

      if (followCursorRef.current && !s.waitForNewMove) {
        s.followUntil = now + 7000;
      }

      if (!s.isDragging) return;
      if (s.pointerId !== null && e.pointerId !== undefined && e.pointerId !== s.pointerId) return;

      if (!s.hasDragged && Math.hypot(e.clientX - s.startClientX, e.clientY - s.startClientY) > 4) {
        s.hasDragged = true;
      }

      if (!s.hasDragged) return;

      // Alinear suavemente el punto donde hiciste clic hacia la coronilla sin pegar tirones
      s.grabOffsetX += (CROWN_X - s.grabOffsetX) * 0.25;
      s.grabOffsetY += (CROWN_Y - s.grabOffsetY) * 0.25;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextX = Math.max(8, Math.min(w - 84, e.clientX - s.grabOffsetX));
      const nextY = Math.max(8, Math.min(h - 84, e.clientY - s.grabOffsetY));

      const dx = nextX - s.posX;
      const dy = nextY - s.posY;

      s.velX = s.velX * 0.45 + dx * 0.55;
      s.velY = s.velY * 0.45 + dy * 0.55;
      s.posX = nextX;
      s.posY = nextY;

      if (Math.abs(dx) > 1.2) {
        setFacingLeft(dx < 0);
      }
    }

    function handleGlobalPointerUp(e) {
      const s = simRef.current;
      if (!s.isDragging) return;
      if (s.pointerId !== null && e.pointerId !== undefined && e.pointerId !== s.pointerId) return;

      const wasDragged = s.hasDragged;
      s.isDragging = false;
      s.pointerId = null;
      setIsGrabbed(false);

      if (!wasDragged) {
        setSquish(true);
        window.setTimeout(() => setSquish(false), 300);

        const result = onInteractRef.current ? onInteractRef.current() : null;
        if (result?.awardedToday) {
          showTimedBubble('¡Mimo diario recibido! +10 monedas ✨', 2800);
        } else {
          const quote = ROAM_QUOTES[Math.floor(Math.random() * ROAM_QUOTES.length)];
          showTimedBubble(quote, 2400);
        }
        return;
      }

      // Mantener las coordenadas exactas donde lo soltaste (cero teletransporte)
      const now = performance.now();
      s.reboundStart = now;
      s.targetX = s.posX;
      s.targetY = s.posY;
      s.pauseUntil = now + 3200;
      s.waitForNewMove = true;

      const quote = DROP_QUOTES[Math.floor(Math.random() * DROP_QUOTES.length)];
      showTimedBubble(quote, 2200);
    }

    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: true });
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerUp);

    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerUp);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    const s = simRef.current;
    if (!s.initialized) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      s.posX = Math.max(48, Math.min(vw - 110, vw * 0.72));
      s.posY = Math.max(120, Math.min(vh - 110, vh * 0.56));
      s.targetX = s.posX;
      s.targetY = s.posY;
      s.nextCuriousRoll = performance.now() + 2000;
      s.initialized = true;
    }

    let lastTime = performance.now();
    let rafId = 0;

    function pickFreeDestination(now) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const minX = 44;
      const maxX = Math.max(minX + 80, w - 104);
      const minY = 104;
      const maxY = Math.max(minY + 100, h - 96);

      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 140;
      s.targetX = Math.max(minX, Math.min(maxX, s.posX + Math.cos(angle) * dist));
      s.targetY = Math.max(minY, Math.min(maxY, s.posY + Math.sin(angle) * dist));
      s.pauseUntil = now + 1200 + Math.random() * 2200;
    }

    function step(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let bounceY = 0;
      let stepSquashX = 1;
      let stepSquashY = 1;
      let tiltDeg = 0;

      if (s.isDragging && s.hasDragged) {
        s.grabOffsetX += (CROWN_X - s.grabOffsetX) * 0.25;
        s.grabOffsetY += (CROWN_Y - s.grabOffsetY) * 0.25;

        const w = window.innerWidth;
        const h = window.innerHeight;
        s.posX = Math.max(8, Math.min(w - 84, pointerRef.current.x - s.grabOffsetX));
        s.posY = Math.max(8, Math.min(h - 84, pointerRef.current.y - s.grabOffsetY));

        s.velX *= 0.84;
        s.velY *= 0.84;

        const speed = Math.hypot(s.velX, s.velY);
        const extraStretch = Math.min(0.34, speed * 0.016);
        const targetStretchY = 1.28 + extraStretch;
        const targetStretchX = 1 / Math.sqrt(targetStretchY);
        // Inercia natural: al mover a la derecha cuelga hacia la izquierda
        const targetTilt = Math.max(-28, Math.min(28, s.velX * 1.15));

        s.stretchX += (targetStretchX - s.stretchX) * 0.3;
        s.stretchY += (targetStretchY - s.stretchY) * 0.3;
        s.tiltDeg += (targetTilt - s.tiltDeg) * 0.25;

        bounceY = 0;
        stepSquashX = s.stretchX;
        stepSquashY = s.stretchY;
        tiltDeg = s.tiltDeg;
      } else if (!s.isDragging) {
        s.stretchX += (1 - s.stretchX) * 0.25;
        s.stretchY += (1 - s.stretchY) * 0.25;
        s.tiltDeg += (0 - s.tiltDeg) * 0.25;

        let reboundX = 1;
        let reboundY = 1;
        if (s.reboundStart > 0) {
          const elapsed = (now - s.reboundStart) / 1000;
          if (elapsed < 0.78) {
            const jellyWave = -Math.sin(elapsed * 20) * Math.exp(-elapsed * 5.2) * 0.36;
            reboundY = 1 + jellyWave;
            reboundX = 1 / Math.sqrt(Math.max(0.55, reboundY));
          } else {
            s.reboundStart = 0;
          }
        }

        const shouldFollowCursor =
          followCursorRef.current &&
          !s.waitForNewMove &&
          pointerRef.current.lastMovedAt > 0 &&
          now < s.followUntil &&
          now >= s.pauseUntil;

        if (shouldFollowCursor) {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const centerX = s.posX + 38;
          const centerY = s.posY + 38;
          const toCursorX = pointerRef.current.x - centerX;
          const toCursorY = pointerRef.current.y - centerY;
          const distToCursor = Math.hypot(toCursorX, toCursorY);

          // Se acerca hasta quedarse a ~74px del cursor para acompañarte sin estorbar al hacer clic
          const comfortRadius = 74;
          if (distToCursor > comfortRadius + 10) {
            const ux = toCursorX / (distToCursor || 1);
            const uy = toCursorY / (distToCursor || 1);
            const goalX = Math.max(16, Math.min(w - 92, pointerRef.current.x - ux * comfortRadius - 38));
            const goalY = Math.max(72, Math.min(h - 90, pointerRef.current.y - uy * comfortRadius - 38));

            const dx = goalX - s.posX;
            const dy = goalY - s.posY;
            const stepDist = Math.hypot(dx, dy);

            if (stepDist > 4) {
              if (Math.abs(dx) > 4) setFacingLeft(dx < 0);
              s.stepPhase += dt * 9.6;
              const hopWave = Math.abs(Math.sin(s.stepPhase));
              const speed = Math.min(stepDist * 4, 42 + hopWave * 44);

              s.posX += (dx / stepDist) * speed * dt;
              s.posY += (dy / stepDist) * speed * dt;

              bounceY = hopWave * 8;
              stepSquashX = (1 + (0.5 - hopWave) * 0.1) * reboundX * s.stretchX;
              stepSquashY = (1 - (0.5 - hopWave) * 0.1) * reboundY * s.stretchY;
              tiltDeg = Math.sin(s.stepPhase) * 3.5 + s.tiltDeg;
            }
          } else {
            // Ya está al lado de tu cursor: respira tranquilo mirándote
            const idleWave = Math.sin(now * 0.0036);
            stepSquashX = (1 + idleWave * 0.028) * reboundX * s.stretchX;
            stepSquashY = (1 - idleWave * 0.028) * reboundY * s.stretchY;
            tiltDeg = s.tiltDeg;
          }
        } else if (now >= s.pauseUntil) {
          // Paseo libre cuando no está siguiendo el cursor
          const dx = s.targetX - s.posX;
          const dy = s.targetY - s.posY;
          const dist = Math.hypot(dx, dy);

          if (dist < 8) {
            pickFreeDestination(now);
          } else {
            const dirX = dx / dist;
            const dirY = dy / dist;
            if (Math.abs(dx) > 4 && now > s.curiousUntil) {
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
      }

      // Mirada hacia el cursor
      let targetLookX = 0;
      let targetLookY = 0;
      if (!s.isDragging && pointerRef.current.lastMovedAt > 0 && (followCursorRef.current || now < s.curiousUntil)) {
        const centerX = s.posX + 38;
        const centerY = s.posY + 38;
        const vx = pointerRef.current.x - centerX;
        const vy = pointerRef.current.y - centerY;
        const vDist = Math.hypot(vx, vy) || 1;
        const strength = Math.min(1, vDist / 110);
        targetLookX = (vx / vDist) * 10.5 * strength;
        targetLookY = (vy / vDist) * 7.5 * strength;

        if (Math.abs(vx) > 20) {
          setFacingLeft(vx < 0);
        }
      }

      s.currentLookX += (targetLookX - s.currentLookX) * 0.2;
      s.currentLookY += (targetLookY - s.currentLookY) * 0.2;

      if (now - s.lastGazeSync > 50) {
        s.lastGazeSync = now;
        setLookOffset({
          x: Number(s.currentLookX.toFixed(2)),
          y: Number(s.currentLookY.toFixed(2)),
        });
      }

      // Transición suave de escala para evitar cualquier salto visual al soltar
      const h = Math.max(300, window.innerHeight);
      const depthRatio = Math.max(0, Math.min(1, (s.posY - 100) / (h - 180)));
      const targetScale = s.isDragging && s.hasDragged ? 1.04 : 0.84 + depthRatio * 0.32;
      s.currentDepthScale += (targetScale - s.currentDepthScale) * 0.18;

      const finalScaleX = s.currentDepthScale * stepSquashX;
      const finalScaleY = s.currentDepthScale * stepSquashY;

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

  function handlePointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const s = simRef.current;
    s.isDragging = true;
    s.hasDragged = false;
    s.pointerId = e.pointerId ?? null;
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

  return (
    <div className="roaming-slime-track">
      <div ref={actorRef} className="roaming-slime-actor">
        {bubbleText && <div className="roaming-slime-bubble">{bubbleText}</div>}
        <div
          role="button"
          tabIndex={0}
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={handlePointerDown}
          aria-label="Agarrar o mimar al Slime"
          title="Arrastra para mover al Slime o haz clic para mimarlo (+10 monedas al día)"
          className={`slime-btn slime-grab-btn ${squish ? 'is-squishing' : ''}`}
          style={{
            background: 'transparent',
            border: 'none',
            padding: 0,
            boxShadow: 'none',
            outline: 'none',
            pointerEvents: 'auto',
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitUserDrag: 'none',
          }}
        >
          <SlimeFigure
            palette={palette}
            mood={mood}
            size={76}
            accessory={accessory}
            flipX={facingLeft}
            isGrabbed={isGrabbed}
            lookOffset={lookOffset}
          />
        </div>
      </div>
    </div>
  );
}