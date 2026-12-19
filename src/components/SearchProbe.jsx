import { useState } from 'react';
import { apiFetch } from '../lib/api.js';
import { CATEGORIES, getCategoryLabel, getSafeHref } from '../lib/categories.js';

export default function SearchProbe({ activeRoom, onItemAdded, onMoodChange }) {
  const [query, setQuery] = useState('arcane');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorText, setErrorText] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);
  const [addingKey, setAddingKey] = useState('');
  const [addedKeys, setAddedKeys] = useState(() => new Set());

  async function handleSearch(event) {
    event.preventDefault();
    const clean = query.trim();
    if (clean.length < 2) return;

    setLoading(true);
    setErrorText('');
    setActionFeedback(null);
    setResult(null);

    try {
      const params = new URLSearchParams({ q: clean });
      if (category) params.set('category', category);

      const data = await apiFetch(`/api/search?${params.toString()}`);
      const local = Array.isArray(data?.local) ? data.local : [];
      const remote = Array.isArray(data?.remote) ? data.remote : [];
      const total = local.length + remote.length;

      setResult({
        local,
        remote,
        remoteLimited: Boolean(data?.remote_limited),
        raw: data,
      });

      if (onMoodChange) onMoodChange(total > 0 ? 'excited' : 'calm');
    } catch (error) {
      setErrorText(`${error.message}${error.code ? ` (${error.code})` : ''}`);
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddResult(item, isRemote) {
    if (!activeRoom) {
      setActionFeedback({
        type: 'error',
        text: 'Crea o selecciona una sala arriba antes de guardar fichas.',
      });
      return;
    }

    const key = isRemote
      ? `remote:${item.source}:${item.external_id}`
      : `local:${item.id || `${item.source}:${item.external_id}`}`;

    setAddingKey(key);
    setActionFeedback(null);

    try {
      let savedRoomItem = null;

      if (
        item.external_id &&
        (item.source === 'wikidata' || item.source === 'wikipedia')
      ) {
        const res = await apiFetch('/api/resolve', {
          method: 'POST',
          body: {
            source: item.source,
            external_id: item.external_id,
            category: category || undefined,
            room_id: activeRoom.id,
            add_to_room: true,
          },
        });
        savedRoomItem = res.room_item;
      } else {
        const res = await apiFetch('/api/items', {
          method: 'POST',
          body: {
            room_id: activeRoom.id,
            category: item.category || category || 'plan',
            title: item.title,
            year: item.year ?? null,
            duration_minutes: item.duration_minutes ?? null,
            synopsis: item.synopsis || null,
            share_to_catalog: false,
          },
        });
        savedRoomItem = res.item;
      }

      setAddedKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });

      if (savedRoomItem && onItemAdded) onItemAdded(savedRoomItem);
      setActionFeedback({
        type: 'ok',
        text: `«${savedRoomItem?.title || item.title}» añadida a «${activeRoom.name}».`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      let text = `${error.message}${error.code ? ` (${error.code})` : ''}`;
      if (error.code === 'PRO_REQUIRED') {
        const catLabel = getCategoryLabel(error.data?.category || category);
        text = `La categoría «${catLabel}» es solo para salas Pro.`;
      }
      setActionFeedback({ type: 'error', text });
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setAddingKey('');
    }
  }

  return (
    <section className="liquid-card panel-card">
      <div>
        <h2 className="panel-title">Buscador (/api/search + /api/resolve)</h2>
        <p className="panel-subtitle">
          Busca primero en tu catálogo y completa con Wikidata o Wikipedia. Puedes guardar cualquier
          ficha en la sala activa.
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSearch}>
        <div className="search-bar">
          <input
            type="text"
            className="field-input"
            placeholder="Buscar película, serie o tema…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={loading}
          />
          <button type="submit" className="btn-primary" disabled={loading || query.trim().length < 2}>
            {loading ? 'Buscando…' : 'Buscar'}
          </button>
        </div>

        <div className="search-filter-row">
          <select
            className="field-input field-select"
            aria-label="Categoría opcional"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={loading}
          >
            <option value="">Categoría automática</option>
            {CATEGORIES.map((cat) => (
              <option
                key={cat.id}
                value={cat.id}
                disabled={Boolean(activeRoom) && !activeRoom.is_pro && !cat.free}
              >
                {cat.label}
                {!cat.free ? ' (Pro)' : ''}
              </option>
            ))}
          </select>
        </div>
      </form>

      {!activeRoom && (
        <div className="form-alert is-info">
          Crea o selecciona una sala arriba para poder pulsar <strong>Añadir</strong>.
        </div>
      )}

      {errorText && (
        <div className="form-alert is-error" role="status">
          {errorText}
        </div>
      )}

      {actionFeedback && (
        <div className={`form-alert is-${actionFeedback.type}`} role="status">
          {actionFeedback.text}
        </div>
      )}

      {result && (
        <>
          <div className="status-row">
            <span className="status-pill is-ok">
              Conectado · {result.local.length} local(es) · {result.remote.length} remoto(s)
            </span>
          </div>

          {result.remoteLimited && (
            <div className="form-alert is-info">
              Wikidata limitó peticiones temporalmente; prueba otra vez en unos segundos.
            </div>
          )}

          {result.local.length > 0 && (
            <div className="search-results">
              <div className="category-group-label">En tu catálogo</div>
              {result.local.slice(0, 6).map((item) => {
                const key = `local:${item.id || `${item.source}:${item.external_id}`}`;
                const isAdded = addedKeys.has(key);
                return (
                  <div key={key} className="search-result-item">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">{item.title}</div>
                        <div className="search-result-meta">
                          {[item.year, getCategoryLabel(item.category), item.source]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={!activeRoom || addingKey === key}
                        onClick={() => handleAddResult(item, false)}
                      >
                        {addingKey === key
                          ? 'Guardando…'
                          : isAdded
                            ? 'Añadida ✓'
                            : '+ Añadir'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {result.remote.length > 0 && (
            <div className="search-results">
              <div className="category-group-label">En Wikidata / Wikipedia</div>
              {result.remote.slice(0, 6).map((item) => {
                const key = `remote:${item.source}:${item.external_id}`;
                const isAdded = addedKeys.has(key);
                const safeLink = getSafeHref(item.wiki_url);
                return (
                  <div key={key} className="search-result-item">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">{item.title}</div>
                        {item.description && (
                          <div className="search-result-meta">{item.description}</div>
                        )}
                        <div className="search-result-meta">
                          {item.source} · {item.external_id}
                          {safeLink && (
                            <>
                              {' · '}
                              <a
                                className="search-result-link"
                                href={safeLink}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Ver ficha
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={!activeRoom || addingKey === key}
                        onClick={() => handleAddResult(item, true)}
                      >
                        {addingKey === key
                          ? 'Guardando…'
                          : isAdded
                            ? 'Añadida ✓'
                            : '+ Añadir'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {result.local.length === 0 && result.remote.length === 0 && (
            <p className="panel-subtitle">No aparecieron resultados para esta búsqueda.</p>
          )}

          <details className="raw-json-box">
            <summary>Ver respuesta JSON completa</summary>
            <pre>{JSON.stringify(result.raw, null, 2)}</pre>
          </details>
        </>
      )}
    </section>
  );
}