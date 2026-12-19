import { useMemo, useState } from 'react';
import {
  ACHIEVEMENT_CATEGORIES,
  evaluateAchievements,
  SLIME_ACCESSORIES,
} from '../lib/achievements.js';
import { getCategoryLabel } from '../lib/categories.js';

export default function StatsView({
  mode, // 'stats' | 'achievements'
  activeRoom,
  items,
  reviewsCount = 0,
  slimeTaps = 0,
  equippedAccessory = 'none',
  onEquipAccessory,
  onNavigate,
}) {
  const [selectedAchCat, setSelectedAchCat] = useState('all');

  const completed = items.filter((i) => i.status === 'completed');
  const inProgress = items.filter((i) => i.status === 'in_progress');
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
  const totalHoursNum = totalMinutes / 60;
  const totalHours = totalHoursNum.toFixed(1);

  const evaluatedAchievements = useMemo(
    () =>
      evaluateAchievements({
        totalItems: items.length,
        totalCompleted: completed.length,
        moviesDone,
        seriesDone,
        plansDone,
        totalHours: Math.floor(totalHoursNum),
        reviewsCount,
        slimeTaps,
      }),
    [
      items.length,
      completed.length,
      moviesDone,
      seriesDone,
      plansDone,
      totalHoursNum,
      reviewsCount,
      slimeTaps,
    ]
  );

  const unlockedTotal = evaluatedAchievements.filter((a) => a.unlocked).length;

  const byCategoryMap = new Map();
  for (const item of items) {
    const entry = byCategoryMap.get(item.category) || { total: 0, completed: 0 };
    entry.total += 1;
    if (item.status === 'completed') entry.completed += 1;
    byCategoryMap.set(item.category, entry);
  }
  const categoryBreakdown = [...byCategoryMap.entries()].sort(
    (a, b) => b[1].total - a[1].total
  );

  if (mode === 'achievements') {
    const visibleCategories =
      selectedAchCat === 'all'
        ? ACHIEVEMENT_CATEGORIES
        : ACHIEVEMENT_CATEGORIES.filter((c) => c.id === selectedAchCat);

    const activeAccObj =
      equippedAccessory && equippedAccessory !== 'none'
        ? SLIME_ACCESSORIES[equippedAccessory]
        : null;

    return (
      <section className="liquid-card panel-card">
        <div className="panel-header-row">
          <div>
            <h2 className="panel-title">
              Logros y accesorios ({unlockedTotal}/{evaluatedAchievements.length})
            </h2>
            <p className="panel-subtitle">
              Desbloquea complementos con vuestra actividad y equípalos directamente sobre el Slime.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onNavigate('cabin')}
          >
            Volver a la cabaña
          </button>
        </div>

        <div className="equipped-banner">
          <span>
            Accesorio actual del Slime:{' '}
            <strong>{activeAccObj ? activeAccObj.label : 'Ninguno (Slime al natural)'}</strong>
          </span>
          {activeAccObj && onEquipAccessory && (
            <button
              type="button"
              className="mini-btn"
              onClick={() => onEquipAccessory('none')}
            >
              Quitar accesorio
            </button>
          )}
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`chip chip-btn ${selectedAchCat === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedAchCat('all')}
          >
            Todos ({unlockedTotal}/{evaluatedAchievements.length})
          </button>
          {ACHIEVEMENT_CATEGORIES.map((cat) => {
            const catItems = evaluatedAchievements.filter((a) => a.category === cat.id);
            const catUnlocked = catItems.filter((a) => a.unlocked).length;
            return (
              <button
                key={cat.id}
                type="button"
                className={`chip chip-btn ${selectedAchCat === cat.id ? 'is-active' : ''}`}
                onClick={() => setSelectedAchCat(cat.id)}
              >
                {cat.label} ({catUnlocked}/{catItems.length})
              </button>
            );
          })}
        </div>

        <div className="ach-sections-stack">
          {visibleCategories.map((cat) => {
            const groupItems = evaluatedAchievements.filter((a) => a.category === cat.id);
            const groupUnlocked = groupItems.filter((a) => a.unlocked).length;

            return (
              <div key={cat.id} className="ach-section-block">
                <div className="ach-section-head">
                  <span className="ach-section-title">{cat.label}</span>
                  <span className="ach-section-count">
                    {groupUnlocked}/{groupItems.length}
                  </span>
                </div>

                <div className="ach-cards-list">
                  {groupItems.map((ach) => {
                    const isEquipped =
                      ach.accessoryId && equippedAccessory === ach.accessoryId;

                    return (
                      <article
                        key={ach.id}
                        className={`ach-card ${ach.unlocked ? 'is-unlocked' : ''}`}
                      >
                        <div className="ach-lock-box" aria-hidden="true">
                          {ach.unlocked ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                              <path
                                d="M12 3L14.7 8.5L20.8 9.4L16.4 13.7L17.4 19.8L12 16.9L6.6 19.8L7.6 13.7L3.2 9.4L9.3 8.5L12 3Z"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                              <rect
                                x="5"
                                y="11"
                                width="14"
                                height="10"
                                rx="2.5"
                                stroke="currentColor"
                                strokeWidth="1.9"
                              />
                              <path
                                d="M8 11V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V11"
                                stroke="currentColor"
                                strokeWidth="1.9"
                                strokeLinecap="round"
                              />
                            </svg>
                          )}
                        </div>

                        <div className="ach-card-body">
                          <div className="ach-card-top">
                            <div>
                              <div className="ach-card-title">{ach.title}</div>
                              <div className="ach-card-desc">{ach.desc}</div>
                            </div>

                            <div className="ach-card-actions">
                              <span className="ach-reward-pill">{ach.reward}</span>
                              {ach.unlocked && ach.accessoryId && onEquipAccessory && (
                                <button
                                  type="button"
                                  className={`mini-btn ${isEquipped ? 'is-equipped-btn' : ''}`}
                                  onClick={() =>
                                    onEquipAccessory(isEquipped ? 'none' : ach.accessoryId)
                                  }
                                >
                                  {isEquipped ? 'Equipado' : 'Equipar'}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="ach-progress-row">
                            <div className="progress-track ach-track">
                              <div
                                className="progress-fill"
                                style={{ width: `${ach.pct}%` }}
                              />
                            </div>
                            <span className="ach-fraction">
                              {ach.current}/{ach.target}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">
            Estadísticas {activeRoom ? `· ${activeRoom.name}` : ''}
          </h2>
          <p className="panel-subtitle">
            Resumen real de lo que habéis guardado, empezado y completado en esta sala.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => onNavigate('achievements')}
        >
          Ver logros ({unlockedTotal}/{evaluatedAchievements.length})
        </button>
      </div>

      {!activeRoom ? (
        <div className="form-alert is-info">
          Selecciona o crea una sala para ver sus estadísticas.
        </div>
      ) : (
        <>
          <div className="stats-kpi-grid">
            <div className="stat-kpi-card">
              <span className="stat-kpi-num">{completed.length}</span>
              <span className="stat-kpi-label">Completadas</span>
            </div>
            <div className="stat-kpi-card">
              <span className="stat-kpi-num">{inProgress.length}</span>
              <span className="stat-kpi-label">En curso</span>
            </div>
            <div className="stat-kpi-card">
              <span className="stat-kpi-num">{pending.length}</span>
              <span className="stat-kpi-label">Pendientes</span>
            </div>
            <div className="stat-kpi-card">
              <span className="stat-kpi-num">{totalHours} h</span>
              <span className="stat-kpi-label">Tiempo completado</span>
            </div>
          </div>

          {categoryBreakdown.length > 0 ? (
            <div className="search-results">
              <div className="category-group-label">Desglose por categoría</div>
              {categoryBreakdown.map(([catId, counts]) => {
                const pct = counts.total
                  ? Math.round((counts.completed / counts.total) * 100)
                  : 0;
                return (
                  <div key={catId} className="search-result-item">
                    <div className="search-result-header">
                      <div className="search-result-title">{getCategoryLabel(catId)}</div>
                      <div className="search-result-meta">
                        {counts.completed} de {counts.total} completadas ({pct}%)
                      </div>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="panel-subtitle">Aún no hay datos suficientes en esta sala.</p>
          )}
        </>
      )}
    </section>
  );
}