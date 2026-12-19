import { getCategoryLabel } from '../lib/categories.js';

export default function StatsView({
  mode, // 'stats' | 'achievements'
  activeRoom,
  items,
  onNavigate,
}) {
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
  const totalHours = (totalMinutes / 60).toFixed(1);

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

  const milestones = [
    {
      id: 'first_item',
      title: 'Primera semilla',
      desc: 'Guarda al menos 1 ficha en la sala.',
      current: Math.min(items.length, 1),
      target: 1,
      reward: 'Lazo clásico del Slime',
    },
    {
      id: 'five_movies',
      title: 'Maratón de cine',
      desc: 'Completa 5 películas en la sala.',
      current: Math.min(moviesDone, 5),
      target: 5,
      reward: 'Gafas de cine 3D',
    },
    {
      id: 'three_series',
      title: 'Enganchadas a la pantalla',
      desc: 'Completa 3 series en la sala.',
      current: Math.min(seriesDone, 3),
      target: 3,
      reward: 'Auriculares cozy',
    },
    {
      id: 'five_plans',
      title: 'Cómplices de planes',
      desc: 'Completa 5 planes o actividades.',
      current: Math.min(plansDone, 5),
      target: 5,
      reward: 'Boina de exploradora',
    },
    {
      id: 'ten_completed',
      title: 'Colección de recuerdos',
      desc: 'Completa 10 fichas en total.',
      current: Math.min(completed.length, 10),
      target: 10,
      reward: 'Corona dorada del Slime',
    },
  ];

  if (mode === 'achievements') {
    return (
      <section className="liquid-card panel-card">
        <div className="panel-header-row">
          <div>
            <h2 className="panel-title">Logros y accesorios del Slime</h2>
            <p className="panel-subtitle">
              Completa películas, series y planes (y pronto reseñas verificadas) para desbloquear
              complementos para el Slime.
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

        <div className="stats-kpi-grid">
          {milestones.map((m) => {
            const unlocked = m.current >= m.target;
            const pct = Math.round((m.current / m.target) * 100);
            return (
              <article
                key={m.id}
                className={`search-result-item ${unlocked ? 'is-unlocked-card' : ''}`}
              >
                <div className="search-result-header">
                  <div>
                    <div className="search-result-title">{m.title}</div>
                    <div className="search-result-meta">{m.desc}</div>
                  </div>
                  <span className={`status-pill ${unlocked ? 'is-ok' : ''}`}>
                    {unlocked ? 'Desbloqueado' : `${m.current}/${m.target}`}
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <div className="search-result-meta">Recompensa: {m.reward}</div>
              </article>
            );
          })}
        </div>

        <div className="form-alert is-info">
          En la siguiente fase conectaremos el apartado de <strong>reseñas con mínimo de palabras</strong> y el equipamiento visual de cada accesorio sobre el Slime.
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
          Ver logros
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