import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.js';
import { CATEGORIES, getCategoryLabel } from '../lib/categories.js';

const AI_TASKS = [
  {
    id: 'guess_title',
    label: 'Adivinar título',
    pro: false,
    placeholder: 'Ej. chica robot en un mundo futuro que la restauran',
    help: 'Describe lo que recuerdes de la trama o personajes y la IA adivina cómo se llama.',
  },
  {
    id: 'clean_item',
    label: 'Limpiar ficha',
    pro: false,
    placeholder: 'Ej. origen 2010 sci fi de sueños',
    help: 'Ordena un título o nota rápida en una ficha lista para guardar.',
  },
  {
    id: 'find_duplicates',
    label: 'Buscar duplicados',
    pro: false,
    placeholder: 'Ej. Arcane',
    help: 'Detecta si el título ya está guardado en tu sala.',
  },
  {
    id: 'mood_search',
    label: 'Por ánimo',
    pro: false,
    placeholder: 'Ej. algo tranquilo y corto para esta noche',
    help: 'Elige hasta 5 opciones de tu sala según tu mood.',
  },
  {
    id: 'draft_list',
    label: 'Borrador de lista',
    pro: false,
    placeholder: 'Ej. pelis de animación para ver en pareja',
    help: 'Propone entre 5 y 8 ideas nuevas para añadir.',
  },
  {
    id: 'tie_breaker',
    label: 'Desempate',
    pro: true,
    placeholder: 'Preferencia opcional (ej. que dure menos de 2h)',
    help: 'Actúa como árbitro entre 2 y 6 fichas de tu sala (Pro).',
  },
  {
    id: 'pack_generator',
    label: 'Generar pack',
    pro: true,
    placeholder: 'Ej. retos tranquilos para un viernes en casa',
    help: 'Crea entre 5 y 8 ideas, retos o dinámicas (Pro).',
  },
];

const CONFIDENCE_LABELS = {
  exact: 'Exacta',
  high: 'Muy probable',
  medium: 'Posible',
  low: 'Alternativa',
};

export default function AiProbe({ activeRoom, roomItems, onItemAdded, onMoodChange }) {
  const [taskId, setTaskId] = useState('guess_title');
  const [text, setText] = useState('una chica robot en un mundo futuro que la restauran');
  const [category, setCategory] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [errorText, setErrorText] = useState('');
  const [savingKey, setSavingKey] = useState('');
  const [savedKeys, setSavedKeys] = useState(() => new Set());
  const [saveFeedback, setSaveFeedback] = useState(null);

  const currentTask = AI_TASKS.find((t) => t.id === taskId) || AI_TASKS[0];
  const isLockedPro = currentTask.pro && !activeRoom?.is_pro;

  useEffect(() => {
    const validIds = new Set(roomItems.map((item) => item.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [roomItems]);

  function handleSelectTask(nextId) {
    setTaskId(nextId);
    setResponse(null);
    setErrorText('');
    setSaveFeedback(null);
  }

  function toggleCandidate(itemId) {
    setSelectedIds((prev) => {
      if (prev.includes(itemId)) return prev.filter((id) => id !== itemId);
      if (prev.length >= 6) return prev;
      return [...prev, itemId];
    });
  }

  async function handleRun(event) {
    event.preventDefault();
    if (!activeRoom || isLockedPro) return;

    setLoading(true);
    setErrorText('');
    setSaveFeedback(null);
    setResponse(null);

    try {
      const body = {
        task: taskId,
        room_id: activeRoom.id,
        text: text.trim(),
      };
      if (category) body.category = category;
      if (taskId === 'tie_breaker') body.item_ids = selectedIds;

      const data = await apiFetch('/api/ai', {
        method: 'POST',
        body,
      });

      setResponse(data);
      if (onMoodChange) {
        onMoodChange(data?.result?.valido === false ? 'calm' : 'excited');
      }
    } catch (error) {
      const detail = error.data?.detail ? ` · ${error.data.detail}` : '';
      let msg = `${error.message}${error.code ? ` (${error.code}${detail})` : ''}`;

      if (error.code === 'RATE_LIMITED') {
        const secs = error.data?.retry_after_seconds;
        msg = secs
          ? `Límite temporal alcanzado. Espera ${secs} s antes de probar otra vez.`
          : 'Límite temporal de IA alcanzado. Espera un momento.';
      } else if (error.code === 'AI_NOT_CONFIGURED') {
        msg = 'Faltan las variables AI_API_URL, AI_API_KEY o AI_MODEL en Vercel.';
      } else if (error.code === 'AI_UNAVAILABLE' || error.code === 'AI_RATE_LIMITED') {
        msg = `El proveedor de IA no respondió${detail}. Revisa tus variables en Vercel o inténtalo en unos segundos.`;
      } else if (error.code === 'PRO_REQUIRED') {
        msg = 'Esta tarea o categoría requiere una sala Pro.';
      }
      setErrorText(msg);
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickSave(key, payload) {
    if (!activeRoom) return;
    setSavingKey(key);
    setSaveFeedback(null);

    try {
      const res = await apiFetch('/api/items', {
        method: 'POST',
        body: {
          room_id: activeRoom.id,
          category: payload.category,
          title: payload.title,
          year: payload.year ?? null,
          synopsis: payload.synopsis || null,
          genres: Array.isArray(payload.genres) ? payload.genres : [],
          tags: Array.isArray(payload.tags) ? payload.tags : [],
          share_to_catalog: false,
        },
      });
      setSavedKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      if (res.item && onItemAdded) onItemAdded(res.item);
      setSaveFeedback({
        type: 'ok',
        text: `«${res.item?.title || payload.title}» añadida a «${activeRoom.name}».`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      setSaveFeedback({
        type: 'error',
        text: `${error.message}${error.code ? ` (${error.code})` : ''}`,
      });
    } finally {
      setSavingKey('');
    }
  }

  const canRun =
    Boolean(activeRoom) &&
    !isLockedPro &&
    !loading &&
    (taskId === 'tie_breaker' ? selectedIds.length >= 2 : text.trim().length >= 2);

  const resData = response?.result;

  return (
    <section className="liquid-card panel-card">
      <div>
        <h2 className="panel-title">Asistente IA (/api/ai)</h2>
        <p className="panel-subtitle">
          Adivina títulos por descripción, limpia fichas, busca por ánimo o genera listas sobre la
          sala activa.
        </p>
      </div>

      <div className="filter-pills">
        {AI_TASKS.map((task) => {
          const locked = task.pro && !activeRoom?.is_pro;
          return (
            <button
              key={task.id}
              type="button"
              className={`chip chip-btn ${taskId === task.id ? 'is-active' : ''} ${
                locked ? 'is-muted' : ''
              }`}
              onClick={() => handleSelectTask(task.id)}
            >
              {task.label}
              {task.pro ? ' · Pro' : ''}
            </button>
          );
        })}
      </div>

      <p className="panel-subtitle">{currentTask.help}</p>

      {!activeRoom ? (
        <div className="form-alert is-info">
          Selecciona o crea una sala arriba para lanzar pruebas de <code>/api/ai</code>.
        </div>
      ) : isLockedPro ? (
        <div className="form-alert is-info">
          La sala <strong>{activeRoom.name}</strong> está en modo Gratis. Esta tarea es solo para
          salas Pro.
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleRun}>
          {taskId === 'tie_breaker' && (
            <div className="field-group">
              <span className="field-label">
                Elige entre 2 y 6 fichas ({selectedIds.length} seleccionada(s))
              </span>
              {roomItems.length < 2 ? (
                <div className="form-alert is-info">
                  Añade al menos 2 fichas en tu sala para probar el desempate.
                </div>
              ) : (
                <div className="candidate-grid">
                  {roomItems.slice(0, 12).map((item) => {
                    const checked = selectedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`candidate-pill ${checked ? 'is-selected' : ''}`}
                        onClick={() => toggleCandidate(item.id)}
                      >
                        {item.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="search-bar">
            <input
              type="text"
              className="field-input"
              maxLength={240}
              placeholder={currentTask.placeholder}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="btn-primary" disabled={!canRun}>
              {loading ? 'Pensando…' : 'Probar IA'}
            </button>
          </div>

          {taskId !== 'tie_breaker' && (
            <div className="search-filter-row">
              <select
                className="field-input field-select"
                aria-label="Categoría preferida opcional"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={loading}
              >
                <option value="">Sin categoría fija</option>
                {CATEGORIES.map((cat) => (
                  <option
                    key={cat.id}
                    value={cat.id}
                    disabled={!activeRoom.is_pro && !cat.free}
                  >
                    {cat.label}
                    {!cat.free ? ' (Pro)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </form>
      )}

      {errorText && (
        <div className="form-alert is-error" role="status">
          {errorText}
        </div>
      )}

      {saveFeedback && (
        <div className={`form-alert is-${saveFeedback.type}`} role="status">
          {saveFeedback.text}
        </div>
      )}

      {response && (
        <div className="ai-result-block">
          <div className="status-row">
            <span className={`status-pill ${resData?.valido ? 'is-ok' : ''}`}>
              {response.task} · {response.mode}
            </span>
            {response.cached && <span className="status-pill">Desde caché (0 cuota)</span>}
            {response.degraded && <span className="status-pill">Respaldo sin IA</span>}
            {response.remaining && (
              <span className="status-pill">
                Te quedan {response.remaining.user} · Sala: {response.remaining.room}
              </span>
            )}
          </div>

          {resData?.valido === false && (
            <div className="form-alert is-info">{resData.motivo}</div>
          )}

          {resData?.valido === true && response.task === 'guess_title' && (
            <div className="search-results">
              {(resData.guesses || []).map((guess, idx) => {
                const key = `guess:${idx}:${guess.title}`;
                return (
                  <div key={key} className="search-result-item">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">
                          {guess.title} ({CONFIDENCE_LABELS[guess.confidence] || guess.confidence})
                        </div>
                        <div className="search-result-meta">
                          {[getCategoryLabel(guess.category), guess.year, guess.reason]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={savingKey === key}
                        onClick={() =>
                          handleQuickSave(key, {
                            category: guess.category,
                            title: guess.title,
                            year: guess.year ?? null,
                            synopsis: guess.reason || null,
                          })
                        }
                      >
                        {savingKey === key
                          ? '…'
                          : savedKeys.has(key)
                            ? 'Añadida ✓'
                            : '+ Añadir'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {resData?.valido === true && response.task === 'clean_item' && (
            <div className="search-result-item">
              <div className="search-result-header">
                <div>
                  <div className="search-result-title">{resData.title}</div>
                  <div className="search-result-meta">
                    {[getCategoryLabel(resData.category), resData.year]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                <button
                  type="button"
                  className="mini-btn"
                  disabled={savingKey === 'clean_item'}
                  onClick={() =>
                    handleQuickSave('clean_item', {
                      category: resData.category,
                      title: resData.title,
                      year: resData.year,
                      synopsis: resData.synopsis_hint,
                      genres: resData.genres,
                      tags: resData.tags,
                    })
                  }
                >
                  {savingKey === 'clean_item'
                    ? 'Guardando…'
                    : savedKeys.has('clean_item')
                      ? 'Añadida ✓'
                      : 'Guardar en sala'}
                </button>
              </div>
              {resData.synopsis_hint && <p className="item-synopsis">{resData.synopsis_hint}</p>}
              {(resData.genres?.length > 0 || resData.tags?.length > 0) && (
                <div className="item-tags-row">
                  {[...(resData.genres || []), ...(resData.tags || [])].map((tag) => (
                    <span key={tag} className="mini-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {resData?.valido === true && response.task === 'find_duplicates' && (
            <div className="search-results">
              {resData.duplicates?.length > 0 ? (
                resData.duplicates.map((dup) => (
                  <div key={dup.item_id} className="search-result-item">
                    <div className="search-result-title">
                      {dup.title} ({CONFIDENCE_LABELS[dup.confidence] || dup.confidence})
                    </div>
                    <div className="search-result-meta">
                      {getCategoryLabel(dup.category)}
                      {dup.year ? ` · ${dup.year}` : ''} · {dup.reason}
                    </div>
                  </div>
                ))
              ) : (
                <div className="form-alert is-ok">No se detectaron duplicados en tu sala.</div>
              )}
            </div>
          )}

          {resData?.valido === true && response.task === 'mood_search' && (
            <div className="search-results">
              {resData.mood_label && (
                <div className="category-group-label">{resData.mood_label}</div>
              )}
              {resData.matches?.length > 0 ? (
                resData.matches.map((match) => (
                  <div key={match.item_id} className="search-result-item">
                    <div className="search-result-title">{match.title}</div>
                    <div className="search-result-meta">
                      {getCategoryLabel(match.category)}
                      {match.year ? ` · ${match.year}` : ''} · {match.reason}
                    </div>
                  </div>
                ))
              ) : (
                <div className="form-alert is-info">
                  Aún no hay suficientes fichas pendientes en la sala para recomendar.
                </div>
              )}
            </div>
          )}

          {resData?.valido === true &&
            (response.task === 'draft_list' || response.task === 'pack_generator') && (
              <div className="search-results">
                <div className="category-group-label">
                  {resData.list_title || resData.pack_title}
                </div>
                {(resData.items || []).map((entry, idx) => {
                  const key = `${response.task}:${idx}:${entry.title}`;
                  return (
                    <div key={key} className="search-result-item">
                      <div className="search-result-header">
                        <div>
                          <div className="search-result-title">{entry.title}</div>
                          <div className="search-result-meta">
                            {[getCategoryLabel(entry.category), entry.year, entry.note]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={savingKey === key}
                          onClick={() =>
                            handleQuickSave(key, {
                              category: entry.category,
                              title: entry.title,
                              year: entry.year ?? null,
                              synopsis: entry.note || null,
                              tags: entry.tags || [],
                            })
                          }
                        >
                          {savingKey === key
                            ? '…'
                            : savedKeys.has(key)
                              ? 'Añadida ✓'
                              : '+ Añadir'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          {resData?.valido === true && response.task === 'tie_breaker' && (
            <div className="search-result-item">
              <div className="search-result-title">Ganadora: {resData.winner_title}</div>
              {resData.runner_up_title && (
                <div className="search-result-meta">Segunda opción: {resData.runner_up_title}</div>
              )}
              <p className="item-synopsis">{resData.verdict}</p>
            </div>
          )}

          <details className="raw-json-box">
            <summary>Ver respuesta JSON completa</summary>
            <pre>{JSON.stringify(response, null, 2)}</pre>
          </details>
        </div>
      )}
    </section>
  );
}