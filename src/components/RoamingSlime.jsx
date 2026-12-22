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

const SLIME_SIZE = 92;
const HALF_SIZE = Math.round(SLIME_SIZE / 2);
const CROWN_X = HALF_SIZE;
const CROWN_Y = 28;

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
    curiousGazeUntil: 0,
    curiousVisitUntil: 0,
    nextVisitRoll: 0,
    waitForNewMove: false,
    lastGazeSync: 0,
    currentLookX: 0,
    currentLookY: 0,
    currentDepthScale: 1,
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
      if (Math.random() < 0.25) {
        s.curiousGazeUntil = Math.max(s.curiousGazeUntil, now + 2200);
      }

      if (s.waitForNewMove && Math.hypot(e.clientX - prevX, e.clientY - prevY) > 16) {
        s.waitForNewMove = false;
      }

      if (!s.isDragging) return;
      if (s.pointerId !== null && e.pointerId !== undefined && e.pointerId !== s.pointerId) return;

      if (!s.hasDragged && Math.hypot(e.clientX - s.startClientX, e.clientY - s.startClientY) > 4) {
        s.hasDragged = true;
      }

      if (!s.hasDragged) return;

      s.grabOffsetX += (CROWN_X - s.grabOffsetX) * 0.25;
      s.grabOffsetY += (CROWN_Y - s.grabOffsetY) * 0.25;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextX = Math.max(8, Math.min(w - (SLIME_SIZE + 8), e.clientX - s.grabOffsetX));
      const nextY = Math.max(8, Math.min(h - (SLIME_SIZE + 8), e.clientY - s.grabOffsetY));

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

      const now = performance.now();
      s.reboundStart = now;
      s.curiousVisitUntil = 0;
      s.nextVisitRoll = now + 18000 + Math.random() * 14000;
      s.pauseUntil = now + 2600;
      s.waitForNewMove = true;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 140;
      s.targetX = Math.max(
        36,
        Math.min(Math.max(120, w - (SLIME_SIZE + 26)), s.posX + Math.cos(angle) * dist)
      );
      s.targetY = Math.max(
        96,
        Math.min(Math.max(200, h - (SLIME_SIZE + 22)), s.posY + Math.sin(angle) * dist)
      );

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
      s.posX = Math.max(40, Math.min(vw - (SLIME_SIZE + 32), vw * 0.72));
      s.posY = Math.max(110, Math.min(vh - (SLIME_SIZE + 32), vh * 0.56));
      s.targetX = Math.max(40, Math.min(vw - (SLIME_SIZE + 32), vw * 0.34));
      s.targetY = Math.max(110, Math.min(vh - (SLIME_SIZE + 32), vh * 0.66));
      s.nextVisitRoll = performance.now() + 15000 + Math.random() * 12000;
      s.initialized = true;
    }

    let lastTime = performance.now();
    let rafId = 0;

    function pickFreeDestination(now) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const minX = 36;
      const maxX = Math.max(minX + 80, w - (SLIME_SIZE + 26));
      const minY = 96;
      const maxY = Math.max(minY + 100, h - (SLIME_SIZE + 22));

      const shortStep = Math.random() < 0.5;
      if (shortStep) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 70 + Math.random() * 140;
        s.targetX = Math.max(minX, Math.min(maxX, s.posX + Math.cos(angle) * dist));
        s.targetY = Math.max(minY, Math.min(maxY, s.posY + Math.sin(angle) * dist));
      } else {
        s.targetX = minX + Math.random() * (maxX - minX);
        s.targetY = minY + Math.random() * (maxY - minY);
      }

      s.pauseUntil = now + 1100 + Math.random() * 2300;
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
        s.posX = Math.max(8, Math.min(w - (SLIME_SIZE + 8), pointerRef.current.x - s.grabOffsetX));
        s.posY = Math.max(8, Math.min(h - (SLIME_SIZE + 8), pointerRef.current.y - s.grabOffsetY));

        s.velX *= 0.84;
        s.velY *= 0.84;

        const speed = Math.hypot(s.velX, s.velY);
        const extraStretch = Math.min(0.32, speed * 0.015);
        const targetStretchY = 1.24 + extraStretch;
        const targetStretchX = 1 / Math.sqrt(targetStretchY);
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
            const jellyWave = -Math.sin(elapsed * 20) * Math.exp(-elapsed * 5.2) * 0.34;
            reboundY = 1 + jellyWave;
            reboundX = 1 / Math.sqrt(Math.max(0.55, reboundY));
          } else {
            s.reboundStart = 0;
          }
        }

        if (now >= s.nextVisitRoll) {
          s.nextVisitRoll = now + 20000 + Math.random() * 18000;
          const cursorActiveRecently =
            pointerRef.current.lastMovedAt > 0 && now - pointerRef.current.lastMovedAt < 3500;

          if (
            followCursorRef.current &&
            !s.waitForNewMove &&
            cursorActiveRecently &&
            Math.random() < 0.35
          ) {
            s.curiousVisitUntil = now + 2800 + Math.random() * 1200;
            s.curiousGazeUntil = s.curiousVisitUntil + 1200;
            s.pauseUntil = 0;
          }
        }

        const isVisitingCursor =
          followCursorRef.current &&
          !s.waitForNewMove &&
          now < s.curiousVisitUntil &&
          now >= s.pauseUntil;

        if (isVisitingCursor) {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const centerX = s.posX + HALF_SIZE;
          const centerY = s.posY + HALF_SIZE;
          const toCursorX = pointerRef.current.x - centerX;
          const toCursorY = pointerRef.current.y - centerY;
          const distToCursor = Math.hypot(toCursorX, toCursorY);

          const comfortRadius = 132;
          if (distToCursor > comfortRadius + 10) {
            const ux = toCursorX / (distToCursor || 1);
            const uy = toCursorY / (distToCursor || 1);
            const goalX = Math.max(
              20,
              Math.min(w - (SLIME_SIZE + 20), pointerRef.current.x - ux * comfortRadius - HALF_SIZE)
            );
            const goalY = Math.max(
              80,
              Math.min(h - (SLIME_SIZE + 20), pointerRef.current.y - uy * comfortRadius - HALF_SIZE)
            );

            const dx = goalX - s.posX;
            const dy = goalY - s.posY;
            const stepDist = Math.hypot(dx, dy);

            if (stepDist > 6) {
              if (Math.abs(dx) > 4) setFacingLeft(dx < 0);
              s.stepPhase += dt * 8.6;
              const hopWave = Math.abs(Math.sin(s.stepPhase));
              const speed = 28 + hopWave * 32;

              s.posX += (dx / stepDist) * speed * dt;
              s.posY += (dy / stepDist) * speed * dt;

              bounceY = hopWave * 8;
              stepSquashX = (1 + (0.5 - hopWave) * 0.09) * reboundX * s.stretchX;
              stepSquashY = (1 - (0.5 - hopWave) * 0.09) * reboundY * s.stretchY;
              tiltDeg = Math.sin(s.stepPhase) * 3.2 + s.tiltDeg;
            }
          } else {
            s.curiousVisitUntil = 0;
            pickFreeDestination(now);
          }
        } else if (now >= s.pauseUntil) {
          const dx = s.targetX - s.posX;
          const dy = s.targetY - s.posY;
          const dist = Math.hypot(dx, dy);

          if (dist < 8) {
            pickFreeDestination(now);
          } else {
            const dirX = dx / dist;
            const dirY = dy / dist;
            if (Math.abs(dx) > 4 && now > s.curiousGazeUntil) {
              setFacingLeft(dx < 0);
            }

            s.stepPhase += dt * 8.2;
            const hopWave = Math.abs(Math.sin(s.stepPhase));
            const stepSpeed = 25 + hopWave * 28;

            s.posX += dirX * stepSpeed * dt;
            s.posY += dirY * stepSpeed * dt;

            bounceY = hopWave * 8;
            stepSquashX = (1 + (0.5 - hopWave) * 0.09) * reboundX * s.stretchX;
            stepSquashY = (1 - (0.5 - hopWave) * 0.09) * reboundY * s.stretchY;
            tiltDeg = Math.sin(s.stepPhase) * 3.0 + s.tiltDeg;
          }
        } else {
          const idleWave = Math.sin(now * 0.0032);
          stepSquashX = (1 + idleWave * 0.025) * reboundX * s.stretchX;
          stepSquashY = (1 - idleWave * 0.025) * reboundY * s.stretchY;
          tiltDeg = s.tiltDeg;
        }
      }

      let targetLookX = 0;
      let targetLookY = 0;
      if (!s.isDragging && now < s.curiousGazeUntil && pointerRef.current.lastMovedAt > 0) {
        const centerX = s.posX + HALF_SIZE;
        const centerY = s.posY + HALF_SIZE;
        const vx = pointerRef.current.x - centerX;
        const vy = pointerRef.current.y - centerY;
        const vDist = Math.hypot(vx, vy) || 1;
        const strength = Math.min(1, vDist / 130);
        targetLookX = (vx / vDist) * 11 * strength;
        targetLookY = (vy / vDist) * 8 * strength;

        if (Math.abs(vx) > 24) {
          setFacingLeft(vx < 0);
        }
      }

      s.currentLookX += (targetLookX - s.currentLookX) * 0.18;
      s.currentLookY += (targetLookY - s.currentLookY) * 0.18;

      if (now - s.lastGazeSync > 50) {
        s.lastGazeSync = now;
        setLookOffset({
          x: Number(s.currentLookX.toFixed(2)),
          y: Number(s.currentLookY.toFixed(2)),
        });
      }

      const h = Math.max(300, window.innerHeight);
      const depthRatio = Math.max(0, Math.min(1, (s.posY - 100) / (h - 200)));
      const targetScale = s.isDragging && s.hasDragged ? 1.03 : 0.9 + depthRatio * 0.16;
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
            size={SLIME_SIZE}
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