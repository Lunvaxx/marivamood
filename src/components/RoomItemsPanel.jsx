import { useState } from 'react';
import { apiFetch } from '../lib/api.js';
import {
  CATEGORIES,
  STATUS_OPTIONS,
  getCategoryLabel,
  getSafeHref,
  getStatusLabel,
  isSafeHttpUrl,
} from '../lib/categories.js';
import { supabase } from '../lib/supabase.js';

const CATEGORY_TABS = [
  { id: 'all', label: 'Todo' },
  { id: 'movie', label: 'Películas' },
  { id: 'series', label: 'Series' },
  { id: 'plan', label: 'Planes' },
  { id: 'other', label: 'Más' },
];

export default function RoomItemsPanel({
  activeRoom,
  items,
  loading,
  errorText,
  onRefreshItems,
  onItemAdded,
  onItemUpdated,
  onItemRemoved,
  onMoodChange,
}) {
  const [tab, setTab] = useState('list');
  const [categoryTab, setCategoryTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('movie');
  const [year, setYear] = useState('');
  const [duration, setDuration] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [primaryLink, setPrimaryLink] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [shareToCatalog, setShareToCatalog] = useState(false);
  const [saving, setSaving] = useState(false);

  const visibleItems = items.filter((item) => {
    const matchStatus = statusFilter === 'all' || item.status === statusFilter;
    if (!matchStatus) return false;

    if (categoryTab === 'all') return true;
    if (categoryTab === 'other') {
      return item.category !== 'movie' && item.category !== 'series' && item.category !== 'plan';
    }
    return item.category === categoryTab;
  });

  async function handleCreateManual(event) {
    event.preventDefault();
    if (!activeRoom) return;

    const cleanTitle = title.trim();
    const cleanLink = primaryLink.trim();

    if (!cleanTitle) {
      setFeedback({ type: 'error', text: 'El título es obligatorio.' });
      return;
    }
    if (cleanLink && !isSafeHttpUrl(cleanLink)) {
      setFeedback({
        type: 'error',
        text: 'El enlace debe empezar por https:// o http://.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const parsedTags = activeRoom.is_pro
      ? tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

    try {
      const res = await apiFetch('/api/items', {
        method: 'POST',
        body: {
          room_id: activeRoom.id,
          category,
          title: cleanTitle,
          year: year.trim() ? Number(year) : null,
          duration_minutes: duration.trim() ? Number(duration) : null,
          synopsis: synopsis.trim() || null,
          primary_link: cleanLink || null,
          tags: parsedTags,
          share_to_catalog: shareToCatalog,
        },
      });

      if (res.item && onItemAdded) onItemAdded(res.item);
      setTitle('');
      setYear('');
      setDuration('');
      setSynopsis('');
      setPrimaryLink('');
      setTagsInput('');
      setShareToCatalog(false);
      setTab('list');
      setFeedback({
        type: 'ok',
        text: `«${res.item?.title || cleanTitle}» guardada en la sala.`,
      });
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      let text = `${error.message}${error.code ? ` (${error.code})` : ''}`;
      if (error.code === 'PRO_REQUIRED') {
        text = `La categoría «${getCategoryLabel(category)}» requiere una sala Pro.`;
      }
      setFeedback({ type: 'error', text });
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(item, nextStatus) {
    if (!supabase || !activeRoom || item.status === nextStatus) return;

    setBusyId(item.id);
    setFeedback(null);

    try {
      const patch = {
        status: nextStatus,
        completed_at: nextStatus === 'completed' ? new Date().toISOString() : null,
      };

      const { data, error } = await supabase
        .from('room_items')
        .update(patch)
        .eq('id', item.id)
        .eq('room_id', activeRoom.id)
        .select(
          'id, room_id, catalog_id, category, title, year, duration_minutes, synopsis, custom_tags, primary_link, status, created_at, added_by'
        )
        .single();

      if (error) throw error;
      if (onItemUpdated) onItemUpdated(data);
      if (onMoodChange) onMoodChange(nextStatus === 'completed' ? 'excited' : 'calm');
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.message || 'No se pudo actualizar el estado.',
      });
    } finally {
      setBusyId('');
    }
  }

  async function handleSoftDelete(item) {
    if (!supabase || !activeRoom) return;

    setBusyId(item.id);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from('room_items')
        .update({
          is_deleted: true,
          deleted_at: new Date().toISOString(),
        })
        .eq('id', item.id)
        .eq('room_id', activeRoom.id);

      if (error) throw error;

      setConfirmDeleteId('');
      if (onItemRemoved) onItemRemoved(item.id);
      setFeedback({
        type: 'ok',
        text: `«${item.title}» se quitó de la lista.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.message || 'No se pudo quitar la ficha.',
      });
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">
            Fichas de la sala {activeRoom ? `(${items.length})` : ''}
          </h2>
          <p className="panel-subtitle">
            {activeRoom
              ? `Separa entre películas, series y planes de «${activeRoom.name}» o añade fichas a mano.`
              : 'Selecciona o crea una sala para ver sus fichas.'}
          </p>
        </div>

        {activeRoom && (
          <button
            type="button"
            className="mini-btn"
            onClick={onRefreshItems}
            disabled={loading}
          >
            {loading ? '…' : 'Recargar'}
          </button>
        )}
      </div>

      {activeRoom && (
        <div className="auth-tabs" role="tablist" aria-label="Vista de fichas">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'list'}
            className={`auth-tab ${tab === 'list' ? 'is-active' : ''}`}
            onClick={() => setTab('list')}
          >
            Lista ({items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'add'}
            className={`auth-tab ${tab === 'add' ? 'is-active' : ''}`}
            onClick={() => setTab('add')}
          >
            + Añadir a mano
          </button>
        </div>
      )}

      {errorText && (
        <div className="form-alert is-error" role="status">
          {errorText}
        </div>
      )}

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {!activeRoom ? (
        <div className="form-alert is-info">
          Crea o selecciona una sala en la pestaña <strong>Cabaña</strong>.
        </div>
      ) : tab === 'add' ? (
        <form className="auth-form" onSubmit={handleCreateManual} noValidate>
          <div className="field-group">
            <label className="field-label" htmlFor="manual-title">
              Título
            </label>
            <input
              id="manual-title"
              type="text"
              className="field-input"
              placeholder="Ej. Noche de pizza y peli"
              maxLength={160}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="compact-fields-row">
            <div className="field-group">
              <label className="field-label" htmlFor="manual-category">
                Categoría
              </label>
              <select
                id="manual-category"
                className="field-input field-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={saving}
              >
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

            <div className="field-group">
              <label className="field-label" htmlFor="manual-year">
                Año (opc.)
              </label>
              <input
                id="manual-year"
                type="number"
                className="field-input"
                placeholder="2026"
                min={1800}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="manual-duration">
                Minutos (opc.)
              </label>
              <input
                id="manual-duration"
                type="number"
                className="field-input"
                placeholder="120"
                min={1}
                max={10000}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="manual-synopsis">
              Nota o sinopsis (opcional)
            </label>
            <textarea
              id="manual-synopsis"
              className="field-input field-textarea"
              placeholder="De qué va o por qué os apetece…"
              maxLength={700}
              rows={2}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="manual-link">
              Enlace opcional (https://…)
            </label>
            <input
              id="manual-link"
              type="url"
              className="field-input"
              placeholder="https://…"
              maxLength={500}
              value={primaryLink}
              onChange={(e) => setPrimaryLink(e.target.value)}
              disabled={saving}
            />
          </div>

          {activeRoom.is_pro && (
            <div className="field-group">
              <label className="field-label" htmlFor="manual-tags">
                Etiquetas separadas por comas (Pro)
              </label>
              <input
                id="manual-tags"
                type="text"
                className="field-input"
                placeholder="tranquila, corta, finde"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                disabled={saving}
              />
            </div>
          )}

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={shareToCatalog}
              onChange={(e) => setShareToCatalog(e.target.checked)}
              disabled={saving}
            />
            <span>Compartir también en el catálogo global comunitario</span>
          </label>

          <button type="submit" className="btn-primary" disabled={saving || !title.trim()}>
            {saving ? 'Guardando…' : 'Guardar ficha'}
          </button>
        </form>
      ) : (
        <>
          <div className="filter-pills">
            {CATEGORY_TABS.map((catTab) => (
              <button
                key={catTab.id}
                type="button"
                className={`chip chip-btn ${categoryTab === catTab.id ? 'is-active' : ''}`}
                onClick={() => setCategoryTab(catTab.id)}
              >
                {catTab.label}
              </button>
            ))}
          </div>

          <div className="filter-pills">
            <button
              type="button"
              className={`chip chip-btn ${statusFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              Todos los estados
            </button>
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip chip-btn ${statusFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="panel-subtitle">Cargando fichas…</p>
          ) : visibleItems.length === 0 ? (
            <p className="panel-subtitle">
              {items.length === 0
                ? 'Esta sala aún no tiene fichas. Añade una desde el buscador o pulsa «+ Añadir a mano».'
                : 'No hay fichas con ese filtro.'}
            </p>
          ) : (
            <div className="search-results items-scroll-list">
              {visibleItems.map((item) => {
                const safeLink = getSafeHref(item.primary_link);
                const isBusy = busyId === item.id;
                const tags = Array.isArray(item.custom_tags) ? item.custom_tags : [];

                return (
                  <article key={item.id} className="search-result-item room-item-card">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">{item.title}</div>
                        <div className="search-result-meta">
                          {[
                            getCategoryLabel(item.category),
                            item.year,
                            item.duration_minutes ? `${item.duration_minutes} min` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <span className="status-pill">{getStatusLabel(item.status)}</span>
                    </div>

                    {item.synopsis && <p className="item-synopsis">{item.synopsis}</p>}

                    {tags.length > 0 && (
                      <div className="item-tags-row">
                        {tags.map((tag) => (
                          <span key={tag} className="mini-tag">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="item-actions-row">
                      <select
                        className="field-input field-select mini-select"
                        aria-label={`Estado de ${item.title}`}
                        value={item.status}
                        disabled={isBusy}
                        onChange={(e) => handleStatusChange(item, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      {safeLink && (
                        <a
                          className="mini-btn link-as-btn"
                          href={safeLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Enlace
                        </a>
                      )}

                      {confirmDeleteId === item.id ? (
                        <div className="confirm-delete-row">
                          <button
                            type="button"
                            className="mini-btn is-danger"
                            disabled={isBusy}
                            onClick={() => handleSoftDelete(item)}
                          >
                            {isBusy ? '…' : 'Sí, quitar'}
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId('')}
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(item.id)}
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}