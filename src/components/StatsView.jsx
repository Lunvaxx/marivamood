import { useEffect, useMemo, useRef, useState } from 'react';
import { evaluateAchievements } from '../lib/achievements.js';

function AchievementStatusIcon({ unlocked }) {
  if (unlocked) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    );
  }

  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function getIsMobileViewport() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 680;
}

export default function StatsView({
  mode = 'stats',
  activeRoom,
  items = [],
  reviewsCount = 0,
  dailyPetCount = 0,
  onNavigate,
}) {
  const [isMobile, setIsMobile] = useState(getIsMobileViewport);
  const [wrappedMode, setWrappedMode] = useState(getIsMobileViewport);
  const [slideIndex, setSlideIndex] = useState(0);
  const touchStartX = useRef(null);

  useEffect(() => {
    function handleResize() {
      const mobileNow = getIsMobileViewport();
      setIsMobile((prevMobile) => {
        if (prevMobile !== mobileNow) {
          setWrappedMode(mobileNow);
        }
        return mobileNow;
      });
    }

    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const stats = useMemo(() => {
    const completed = items.filter((i) => i.status === 'completed');
    const pending = items.filter((i) => i.status === 'pending');
    const moviesDone = completed.filter((i) => i.category === 'movie').length;
    const seriesDone = completed.filter((i) => i.category === 'series').length;
    const plansDone = completed.filter(
      (i) => i.category !== 'movie' && i.category !== 'series'
    ).length;
    const totalMinutes = completed.reduce(
      (acc, item) => acc + (Number(item.duration_minutes) || 0),
      0
    );

    return {
      totalItems: items.length,
      pendingCount: pending.length,
      totalCompleted: completed.length,
      moviesDone,
      seriesDone,
      plansDone,
      totalHours: Math.floor(totalMinutes / 60),
    };
  }, [items]);

  const statCards = useMemo(
    () => [
      {
        id: 'completed',
        eyebrow: 'PROGRESO DE LA SALA',
        value: String(stats.totalCompleted),
        label: 'Completadas',
        headline:
          stats.totalCompleted > 0
            ? 'Vuestro historial en marcha'
            : 'A punto de estrenar la lista',
        detail:
          stats.totalCompleted > 0
            ? `Ya habéis terminado ${stats.totalCompleted} ${stats.totalCompleted === 1 ? 'ficha compartida' : 'fichas compartidas'} en la cabaña.`
            : 'Todavía no habéis marcado ninguna ficha como completada. ¡Elegid una hoy!',
        gradient: 'linear-gradient(145deg, rgba(56, 189, 248, 0.22), rgba(99, 102, 241, 0.14))',
      },
      {
        id: 'pending',
        eyebrow: 'EN RECÁMARA',
        value: String(stats.pendingCount),
        label: 'Pendientes',
        headline:
          stats.pendingCount > 0
            ? 'Planes esperando su turno'
            : 'Lista al día sin pendientes',
        detail:
          stats.pendingCount > 0
            ? `Tenéis ${stats.pendingCount} ${stats.pendingCount === 1 ? 'idea guardada' : 'ideas guardadas'} listas para el decisor rápido.`
            : 'No queda nada pendiente ahora mismo. Añadid nuevas ideas desde Explorar.',
        gradient: 'linear-gradient(145deg, rgba(168, 85, 247, 0.22), rgba(236, 72, 153, 0.14))',
      },
      {
        id: 'movies',
        eyebrow: 'SESIÓN DE CINE',
        value: String(stats.moviesDone),
        label: 'Películas vistas',
        headline:
          stats.moviesDone > 0
            ? 'Tardes y noches de película'
            : 'Cartelera por estrenar',
        detail:
          stats.moviesDone > 0
            ? `Lleváis ${stats.moviesDone} ${stats.moviesDone === 1 ? 'película vista' : 'películas vistas'} juntos en esta sala.`
            : 'Aún no habéis completado ninguna película en esta sala.',
        gradient: 'linear-gradient(145deg, rgba(244, 63, 94, 0.22), rgba(251, 146, 60, 0.14))',
      },
      {
        id: 'series',
        eyebrow: 'MARATONES',
        value: String(stats.seriesDone),
        label: 'Series vistas',
        headline:
          stats.seriesDone > 0
            ? 'Capítulos que enganchan'
            : 'Ninguna serie terminada aún',
        detail:
          stats.seriesDone > 0
            ? `Habéis completado ${stats.seriesDone} ${stats.seriesDone === 1 ? 'serie entera' : 'series enteras'} en compañía.`
            : 'Cuando terminéis vuestra primera serie aparecerá destacada aquí.',
        gradient: 'linear-gradient(145deg, rgba(16, 185, 129, 0.22), rgba(6, 182, 212, 0.14))',
      },
      {
        id: 'plans',
        eyebrow: 'FUERA DE PANTALLA',
        value: String(stats.plansDone),
        label: 'Planes hechos',
        headline:
          stats.plansDone > 0
            ? 'Momentos más allá del sofá'
            : 'Vuestro primer plan os espera',
        detail:
          stats.plansDone > 0
            ? `Ya sumáis ${stats.plansDone} ${stats.plansDone === 1 ? 'plan o actividad realizada' : 'planes o actividades realizadas'}.`
            : 'Apuntad escapadas, juegos o planes especiales para ir sumándolos.',
        gradient: 'linear-gradient(145deg, rgba(245, 158, 11, 0.22), rgba(234, 88, 12, 0.14))',
      },
      {
        id: 'hours',
        eyebrow: 'RELOJ DE LA CABAÑA',
        value: `${stats.totalHours} h`,
        label: 'Tiempo compartido',
        headline:
          stats.totalHours > 0
            ? 'Horas disfrutadas juntos'
            : 'El contador acaba de empezar',
        detail:
          stats.totalHours > 0
            ? `Acumuláis ${stats.totalHours} ${stats.totalHours === 1 ? 'hora' : 'horas'} de contenido completado en la sala.`
            : 'Cada ficha con duración que completéis irá sumando horas aquí.',
        gradient: 'linear-gradient(145deg, rgba(99, 102, 241, 0.24), rgba(56, 189, 248, 0.14))',
      },
      {
        id: 'reviews',
        eyebrow: 'TU CRITERIO',
        value: String(reviewsCount),
        label: 'Tus reseñas',
        headline:
          reviewsCount > 0
            ? 'Tu huella en la colección'
            : 'Sin reseñas escritas todavía',
        detail:
          reviewsCount > 0
            ? `Has dejado ${reviewsCount} ${reviewsCount === 1 ? 'opinión guardada' : 'opiniones guardadas'} sobre lo que habéis visto.`
            : 'Puntúa y comenta lo que vayáis terminando para recordar qué os gustó más.',
        gradient: 'linear-gradient(145deg, rgba(236, 72, 153, 0.22), rgba(168, 85, 247, 0.14))',
      },
      {
        id: 'slime',
        eyebrow: 'VÍNCULO CON EL SLIME',
        value: String(dailyPetCount),
        label: 'Días mimando al Slime',
        headline:
          dailyPetCount > 0
            ? 'Cuidando al compañero de sala'
            : 'Tu Slime espera su primer mimo',
        detail:
          dailyPetCount > 0
            ? `Has mimado al Slime durante ${dailyPetCount} ${dailyPetCount === 1 ? 'día distinto' : 'días distintos'}.`
            : 'Toca al Slime una vez al día para subir vuestro vínculo y ganar monedas.',
        gradient: 'linear-gradient(145deg, rgba(45, 212, 191, 0.24), rgba(59, 130, 246, 0.14))',
      },
    ],
    [stats, reviewsCount, dailyPetCount]
  );

  const achievements = useMemo(
    () =>
      evaluateAchievements({
        totalItems: stats.totalItems,
        totalCompleted: stats.totalCompleted,
        moviesDone: stats.moviesDone,
        seriesDone: stats.seriesDone,
        plansDone: stats.plansDone,
        totalHours: stats.totalHours,
        reviewsCount,
        dailyPetCount,
      }),
    [stats, reviewsCount, dailyPetCount]
  );

  const groupedAchievements = useMemo(() => {
    const map = new Map();
    achievements.forEach((ach) => {
      if (!map.has(ach.category)) map.set(ach.category, []);
      map.get(ach.category).push(ach);
    });
    return Array.from(map.entries());
  }, [achievements]);

  const totalUnlocked = achievements.filter((a) => a.unlocked).length;
  const safeIndex = Math.min(slideIndex, Math.max(0, statCards.length - 1));
  const currentCard = statCards[safeIndex];

  function goPrevSlide() {
    setSlideIndex((prev) => (prev <= 0 ? statCards.length - 1 : prev - 1));
  }

  function goNextSlide() {
    setSlideIndex((prev) => (prev >= statCards.length - 1 ? 0 : prev + 1));
  }

  function handleCardTap(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.35) {
      goPrevSlide();
    } else {
      goNextSlide();
    }
  }

  function handleTouchStart(e) {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  }

  function handleTouchEnd(e) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;

    if (Math.abs(deltaX) < 36) return;
    if (deltaX < 0) {
      goNextSlide();
    } else {
      goPrevSlide();
    }
  }

  return (
    <>
      <section className="liquid-card panel-card">
        <div className="panel-header-row">
          <div>
            <div className="hero-eyebrow">
              {activeRoom ? `Sala: ${activeRoom.name}` : 'Resumen general'}
            </div>
            <h2 className="panel-title">
              {mode === 'achievements'
                ? `Logros de la cabaña (${totalUnlocked}/${achievements.length})`
                : 'Estadísticas y progreso'}
            </h2>
          </div>

          <div className="filter-pills">
            <button
              type="button"
              className={`chip chip-btn ${mode === 'stats' ? 'is-active' : ''}`}
              onClick={() => onNavigate && onNavigate('stats')}
            >
              Estadísticas
            </button>
            <button
              type="button"
              className={`chip chip-btn ${mode === 'achievements' ? 'is-active' : ''}`}
              onClick={() => onNavigate && onNavigate('achievements')}
            >
              Logros ({totalUnlocked}/{achievements.length})
            </button>
            {mode === 'stats' && (
              <button
                type="button"
                className={`chip chip-btn ${wrappedMode ? 'is-active' : ''}`}
                onClick={() => setWrappedMode((prev) => !prev)}
              >
                {wrappedMode ? (isMobile ? 'Ver todas' : 'Vista cuadrícula') : 'Estilo Wrapped'}
              </button>
            )}
          </div>
        </div>

        {mode === 'stats' && !wrappedMode && (
          <div className="stats-grid">
            {statCards.map((card, idx) => (
              <button
                key={card.id}
                type="button"
                className="stat-box"
                onClick={() => {
                  setSlideIndex(idx);
                  setWrappedMode(true);
                }}
                title="Pulsa para ver esta tarjeta en grande"
              >
                <span className="stat-value">{card.value}</span>
                <span className="stat-label">{card.label}</span>
              </button>
            ))}
          </div>
        )}

        {mode === 'stats' && wrappedMode && currentCard && (
          <div className="wrapped-deck">
            <div className="wrapped-story-card" style={{ backgroundImage: currentCard.gradient }}>
              <div className="wrapped-progress-bars" role="tablist" aria-label="Tarjetas de estadísticas">
                {statCards.map((card, idx) => (
                  <button
                    key={card.id}
                    type="button"
                    aria-label={`Ver ${card.label}`}
                    className={`wrapped-progress-segment ${
                      idx === safeIndex ? 'is-current' : idx < safeIndex ? 'is-seen' : ''
                    }`}
                    onClick={() => setSlideIndex(idx)}
                  />
                ))}
              </div>

              <div
                key={currentCard.id}
                className="wrapped-card-body"
                onClick={handleCardTap}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <span className="wrapped-eyebrow">{currentCard.eyebrow}</span>

                <div className="wrapped-center">
                  <span className="wrapped-big-value">{currentCard.value}</span>
                  <span className="wrapped-big-label">{currentCard.label}</span>
                </div>

                <div className="wrapped-copy">
                  <h3 className="wrapped-headline">{currentCard.headline}</h3>
                  <p className="wrapped-detail">{currentCard.detail}</p>
                </div>
              </div>
            </div>

            <div className="wrapped-nav-row">
              <button type="button" className="btn-secondary" onClick={goPrevSlide}>
                ← Anterior
              </button>
              <span className="wrapped-counter">
                {safeIndex + 1} / {statCards.length}
              </span>
              <button type="button" className="btn-primary" onClick={goNextSlide}>
                {safeIndex === statCards.length - 1 ? 'Volver al inicio ↻' : 'Siguiente →'}
              </button>
            </div>
          </div>
        )}
      </section>

      {groupedAchievements.map(([categoryName, list]) => {
        const unlockedInCat = list.filter((item) => item.unlocked).length;
        return (
          <section key={categoryName} className="liquid-card panel-card">
            <div className="panel-header-row">
              <div className="hero-eyebrow">{categoryName.toUpperCase()}</div>
              <span className="wardrobe-item-meta">
                {unlockedInCat}/{list.length}
              </span>
            </div>

            <div className="achievements-list">
              {list.map((ach) => (
                <article
                  key={ach.id}
                  className={`achievement-row ${ach.unlocked ? 'is-unlocked' : ''}`}
                >
                  <div className="achievement-icon" aria-hidden="true">
                    <AchievementStatusIcon unlocked={ach.unlocked} />
                  </div>

                  <div className="achievement-body">
                    <div className="achievement-top">
                      <div>
                        <h3 className="achievement-title">{ach.title}</h3>
                        <p className="achievement-desc">{ach.desc}</p>
                      </div>
                      <span className="achievement-reward">{ach.rewardLabel}</span>
                    </div>

                    <div className="achievement-progress-row">
                      <div className="achievement-bar">
                        <div
                          className="achievement-bar-fill"
                          style={{ width: `${ach.pct}%` }}
                        />
                      </div>
                      <span className="achievement-count">
                        {ach.current}/{ach.target}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}