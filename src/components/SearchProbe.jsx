import { useState } from 'react';
import { apiFetch } from '../lib/api.js';

function extractItems(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function getItemTitle(item) {
  return item?.title || item?.name || item?.label || 'Sin título';
}

function getItemMeta(item) {
  const parts = [];
  if (item?.year || item?.release_year) parts.push(item.year || item.release_year);
  if (item?.type || item?.kind || item?.category) parts.push(item.type || item.kind || item.category);
  if (item?.source) parts.push(item.source);
  return parts.join(' · ');
}

export default function SearchProbe({ onMoodChange }) {
  const [query, setQuery] = useState('matrix');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { ok, statusText, items, raw }
  const [errorText, setErrorText] = useState('');

  async function handleSearch(event) {
    event.preventDefault();
    const clean = query.trim();
    if (!clean) return;

    setLoading(true);
    setErrorText('');
    setResult(null);

    try {
      const data = await apiFetch(`/api/search?q=${encodeURIComponent(clean)}`);
      const items = extractItems(data);
      setResult({
        statusText: items.length > 0 ? `${items.length} resultado(s)` : 'Respuesta OK',
        items,
        raw: data,
      });
      if (onMoodChange) onMoodChange(items.length > 0 ? 'excited' : 'calm');
    } catch (error) {
      setErrorText(`${error.message}${error.code ? ` (${error.code})` : ''}`);
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="liquid-card panel-card">
      <div>
        <h2 className="panel-title">Prueba real de /api/search</h2>
        <p className="panel-subtitle">
          Envía tu token de sesión real a <code>/api/search</code> para confirmar que frontend y
          servidor ya hablan entre sí.
        </p>
      </div>

      <form className="search-bar" onSubmit={handleSearch}>
        <input
          type="text"
          className="field-input"
          placeholder="Buscar película, serie o tema…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={loading}
        />
        <button type="submit" className="btn-primary" disabled={loading || !query.trim()}>
          {loading ? 'Buscando…' : 'Probar'}
        </button>
      </form>

      {errorText && (
        <div className="form-alert is-error" role="status">
          {errorText}
        </div>
      )}

      {result && (
        <>
          <div className="status-row">
            <span className="status-pill is-ok">Conectado · {result.statusText}</span>
          </div>

          {result.items.length > 0 && (
            <div className="search-results">
              {result.items.slice(0, 5).map((item, idx) => {
                if (!item || typeof item !== 'object') {
                  return (
                    <div key={idx} className="search-result-item">
                      <span className="search-result-title">{String(item)}</span>
                    </div>
                  );
                }
                const meta = getItemMeta(item);
                return (
                  <div key={item.id || item.qid || idx} className="search-result-item">
                    <span className="search-result-title">{getItemTitle(item)}</span>
                    {meta && <span className="search-result-meta">{meta}</span>}
                  </div>
                );
              })}
            </div>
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