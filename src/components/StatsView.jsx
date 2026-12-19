import { useMemo } from 'react';
import { evaluateAchievements } from '../lib/achievements.js';

export default function StatsView({
  mode = 'stats',
  activeRoom,
  items = [],
  reviewsCount = 0,
  dailyPetCount = 0,
  onNavigate,
}) {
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
          </div>
        </div>

        {mode === 'stats' && (
          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-value">{stats.totalCompleted}</span>
              <span className="stat-label">Completadas</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.pendingCount}</span>
              <span className="stat-label">Pendientes</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.moviesDone}</span>
              <span className="stat-label">Películas vistas</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.seriesDone}</span>
              <span className="stat-label">Series vistas</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.plansDone}</span>
              <span className="stat-label">Planes hechos</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.totalHours} h</span>
              <span className="stat-label">Tiempo compartido</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{reviewsCount}</span>
              <span className="stat-label">Tus reseñas</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{dailyPetCount}</span>
              <span className="stat-label">Días mimando al Slime</span>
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
                    {ach.unlocked ? '★' : '🔒'}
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