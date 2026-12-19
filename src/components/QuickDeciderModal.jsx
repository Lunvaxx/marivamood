import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const CATEGORY_OPTIONS = [
  { id: 'all', label: 'Todo' },
  { id: 'movie', label: 'Películas' },
  { id: 'series', label: 'Series' },
  { id: 'plan', label: 'Planes' },
];

const DURATION_OPTIONS = [
  { id: 'any', label: 'Cualquier duración' },
  { id: 'short', label: 'Corto (≤ 45 min)' },
  { id: 'medium', label: 'Sesión (≤ 2 h)' },
];

function getCategoryLabel(category) {
  if (category === 'movie') return 'Película';
  if (category === 'series') return 'Serie';
  return 'Plan / Actividad';
}

export default function QuickDeciderModal({
  isOpen,
  onClose,
  activeRoom,
  items = [],
  onItemUpdated,
  onMoodChange,
  onNavigateToLibrary,
}) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [durationFilter, setDurationFilter] = useState('any');
  const [isRolling, setIsRolling] = useState(false);
  const [highlightedItem, setHighlightedItem] = useState(null);
  const [winner, setWinner] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const rollTimerRef = useRef(0);

  const pendingItems = useMemo(
    () => items.filter((item) => item.status === 'pending'),
    [items]
  );

  const candidates = useMemo(() => {
    return pendingItems.filter((item) => {
      if (categoryFilter === 'movie' && item.category !== 'movie') return false;
      if (categoryFilter === 'series' && item.category !== 'series') return false;
      if (
        categoryFilter === 'plan' &&
        (item.category === 'movie' || item.category === 'series')
      ) {
        return false;
      }

      const mins = Number(item.duration_minutes) || 0;
      if (durationFilter === 'short' && mins > 0 && mins > 45) return false;
      if (durationFilter === 'medium' && mins > 0 && mins > 120) return false;

      return true;
    });
  }, [pendingItems, categoryFilter, durationFilter]);

  useEffect(() => {
    if (!isOpen) {
      window.clearTimeout(rollTimerRef.current);
      setIsRolling(false);
      setWinner(null);
      setHighlightedItem(null);
      setFeedback('');
    }
  }, [isOpen]);

  useEffect(() => {
    return () => window.clearTimeout(rollTimerRef.current);
  }, []);

  if (!isOpen) return null;

  function startRoll() {
    if (candidates.length === 0 || isRolling) return;

    setFeedback('');
    setWinner(null);
    setIsRolling(true);

    // Elegir ganador final evitando repetir el anterior si hay más de una opción
    let pool = candidates;
    if (winner && candidates.length > 1) {
      pool = candidates.filter((c) => c.id !== winner.id);
    }
    const finalPick = pool[Math.floor(Math.random() * pool.length)];

    const totalTicks = candidates.length === 1 ? 4 : 14;
    let tick = 0;

    function stepRoll() {
      tick += 1;
      if (tick >= totalTicks) {
        setHighlightedItem(finalPick);
        setWinner(finalPick);
        setIsRolling(false);
        if (onMoodChange) onMoodChange('excited');
        return;
      }

      const randomPreview = candidates[Math.floor(Math.random() * candidates.length)];
      setHighlightedItem(randomPreview);

      const delay = 50 + Math.pow(tick / totalTicks, 2) * 165;
      rollTimerRef.current = window.setTimeout(stepRoll, delay);
    }

    stepRoll();
  }

  async function handleMarkCompleted() {
    if (!winner || !supabase || completing) return;

    setCompleting(true);
    setFeedback('');
    try {
      const { data, error } = await supabase
        .from('room_items')
        .update({ status: 'completed' })
        .eq('id', winner.id)
        .select()
        .single();

      if (error) throw error;

      const updated = data || { ...winner, status: 'completed' };
      if (onItemUpdated) onItemUpdated(updated);
      if (onMoodChange) onMoodChange('excited');
      setWinner(updated);
      setFeedback('¡Marcada como completada! Habéis ganado +15 monedas Slime.');
    } catch (err) {
      setFeedback(err?.message || 'No se pudo actualizar la ficha.');
    } finally {
      setCompleting(false);
    }
  }

  const activeCard = winner || highlightedItem;

  return (
    <div
      className="decider-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decider-modal-title"
      onClick={onClose}
    >
      <div
        className="liquid-card decider-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header-row">
          <div>
            <div className="hero-eyebrow">
              Decisor rápido · {activeRoom?.name || 'Sala activa'}
            </div>
            <h3 id="decider-modal-title" className="panel-title">
              ¿Qué elegimos hoy sin dar vueltas?
            </h3>
          </div>

          <button type="button" className="icon-pill-btn" onClick={onClose}>
            Cerrar
          </button>
        </div>

        {/* Filtros rápidos */}
        <div className="decider-filters-stack">
          <div className="filter-pills">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip chip-btn ${categoryFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => {
                  setCategoryFilter(opt.id);
                  setWinner(null);
                  setHighlightedItem(null);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="filter-pills">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip chip-btn ${durationFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => {
                  setDurationFilter(opt.id);
                  setWinner(null);
                  setHighlightedItem(null);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Escenario del sorteo */}
        {candidates.length === 0 ? (
          <div className="decider-empty-box">
            <p className="panel-subtitle">
              {pendingItems.length === 0
                ? 'Aún no tenéis fichas pendientes en esta sala.'
                : 'Ninguna ficha pendiente coincide con estos filtros.'}
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onClose();
                if (onNavigateToLibrary) onNavigateToLibrary();
              }}
            >
              Añadir fichas en Explorar y Listas
            </button>
          </div>
        ) : (
          <>
            <div className={`decider-stage-card ${isRolling ? 'is-rolling' : ''} ${winner ? 'is-winner' : ''}`}>
              {activeCard ? (
                <>
                  <div className="hero-eyebrow">
                    {getCategoryLabel(activeCard.category)}
                    {activeCard.year ? ` · ${activeCard.year}` : ''}
                    {activeCard.duration_minutes ? ` · ${activeCard.duration_minutes} min` : ''}
                  </div>
                  <h4 className="decider-winner-title">{activeCard.title}</h4>
                  {activeCard.synopsis && (
                    <p className="search-result-synopsis">{activeCard.synopsis}</p>
                  )}
                </>
              ) : (
                <p className="panel-subtitle">
                  Hay <strong>{candidates.length}</strong> opción(es) lista(s) para el sorteo.
                </p>
              )}
            </div>

            {feedback && (
              <div className="form-alert is-ok" role="status">
                {feedback}
              </div>
            )}

            <div className="hero-actions">
              <button
                type="button"
                className="btn-primary"
                disabled={isRolling}
                onClick={startRoll}
              >
                {isRolling
                  ? 'Eligiendo…'
                  : winner
                    ? 'Volver a tirar'
                    : `Elegir al azar (${candidates.length})`}
              </button>

              {winner && winner.primary_link && (
                <a
                  href={winner.primary_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  Abrir enlace
                </a>
              )}

              {winner && winner.status === 'pending' && (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={completing}
                  onClick={handleMarkCompleted}
                >
                  {completing ? 'Completando…' : 'Marcar completada (+15)'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}