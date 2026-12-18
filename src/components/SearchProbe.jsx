import { useState } from 'react';
import { apiFetch } from '../lib/api.js';

function getSafeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export default function SearchProbe({ onMoodChange }) {
  const [query, setQuery] = useState('arcane');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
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

  return (
    <section className="liquid-card panel-card">
      <div>
        <h2 className="panel-title">Buscador conectado a /api/search</h2>
        <p className="panel-subtitle">
          Consulta primero tu catálogo global en Supabase y completa resultados con Wikidata o
          Wikipedia.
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
        <button type="submit" className="btn-primary" disabled={loading || query.trim().length < 2}>
          {loading ? 'Buscando…' : 'Buscar'}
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
              {result.local.slice(0, 5).map((item) => (
                <div key={item.id || `${item.source}-${item.external_id}`} className="search-result-item">
                  <span className="search-result-title">{item.title}</span>
                  <span className="search-result-meta">
                    {[item.year, item.category, item.source].filter(Boolean).join(' · ')}
                  </span>
                </div>
              ))}
            </div>
          )}

          {result.remote.length > 0 && (
            <div className="search-results">
              <div className="category-group-label">En Wikidata / Wikipedia</div>
              {result.remote.slice(0, 5).map((item) => {
                const safeLink = getSafeUrl(item.wiki_url);
                return (
                  <div
                    key={`${item.source}-${item.external_id}`}
                    className="search-result-item"
                  >
                    <span className="search-result-title">{item.title}</span>
                    {item.description && (
                      <span className="search-result-meta">{item.description}</span>
                    )}
                    <span className="search-result-meta">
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
                    </span>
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