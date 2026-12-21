import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api.js';
import { CATEGORIES, getCategoryLabel } from '../lib/categories.js';
import {
  analyzeReviewText,
  MIN_REVIEW_WORDS,
  validateVerifiedReview,
} from '../lib/reviews.js';
import { supabase } from '../lib/supabase.js';

const STATUS_OPTIONS = [
  { id: 'pending', label: 'Pendiente' },
  { id: 'in_progress', label: 'En curso' },
  { id: 'completed', label: 'Completada' },
];

export default function RoomItemsPanel({
  activeRoom,
  items,
  reviews = [],
  currentUserId = '',
  loading,
  errorText,
  onRefreshItems,
  onItemAdded,
  onItemUpdated,
  onItemRemoved,
  onReviewSaved,
  onMoodChange,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedListId, setSelectedListId] = useState('all');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState('');
  const [deletingList, setDeletingList] = useState(false);

  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualCategory, setManualCategory] = useState('movie');
  const [manualMinutes, setManualMinutes] = useState('');
  const [manualSynopsis, setManualSynopsis] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const [roomLists, setRoomLists] = useState([]);
  const [listLinks, setListLinks] = useState([]);
  const [showNewListForm, setShowNewListForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [savingList, setSavingList] = useState(false);
  const [openListPickerItemId, setOpenListPickerItemId] = useState('');
  const [togglingLinkKey, setTogglingLinkKey] = useState('');

  const [openReviewItemId, setOpenReviewItemId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const roomId = activeRoom?.id || '';

  const loadRoomLists = useCallback(async () => {
    if (!supabase || !roomId) {
      setRoomLists([]);
      setListLinks([]);
      return;
    }

    const [{ data: listsData }, { data: linksData }] = await Promise.all([
      supabase
        .from('lists')
        .select('id, room_id, name, description, is_default, created_at')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true }),
      supabase
        .from('list_items')
        .select('id, room_id, list_id, room_item_id')
        .eq('room_id', roomId),
    ]);

    setRoomLists(listsData || []);
    setListLinks(linksData || []);
  }, [roomId]);

  useEffect(() => {
    setSelectedListId('all');
    setConfirmDeleteListId('');
    setOpenReviewItemId('');
    setOpenListPickerItemId('');
    loadRoomLists();
  }, [roomId, loadRoomLists]);

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let completed = 0;
    for (const item of items) {
      if (item.status === 'completed') completed += 1;
      else if (item.status === 'in_progress') inProgress += 1;
      else pending += 1;
    }
    return { pending, inProgress, completed };
  }, [items]);

  const reviewsByItem = useMemo(() => {
    const map = new Map();
    for (const rev of reviews) {
      const arr = map.get(rev.room_item_id) || [];
      arr.push(rev);
      map.set(rev.room_item_id, arr);
    }
    return map;
  }, [reviews]);

  const filteredItems = useMemo(() => {
    const allowedItemIds =
      selectedListId === 'all'
        ? null
        : new Set(
            listLinks
              .filter((link) => link.list_id === selectedListId)
              .map((link) => link.room_item_id)
          );

    return items.filter((item) => {
      if (allowedItemIds && !allowedItemIds.has(item.id)) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [items, listLinks, selectedListId, statusFilter, categoryFilter]);

  const reviewAnalysis = useMemo(
    () => analyzeReviewText(reviewComment),
    [reviewComment]
  );

  async function handleCreateManualItem(event) {
    event.preventDefault();
    if (!activeRoom || !manualTitle.trim()) return;

    setSavingManual(true);
    setFeedback(null);

    try {
      const res = await apiFetch('/api/items', {
        method: 'POST',
        body: {
          room_id: activeRoom.id,
          category: manualCategory,
          title: manualTitle.trim(),
          duration_minutes: manualMinutes ? Math.max(1, Number(manualMinutes)) : null,
          synopsis: manualSynopsis.trim() || null,
          share_to_catalog: false,
        },
      });

      const created = res?.item;
      if (created && onItemAdded) onItemAdded(created);

      setManualTitle('');
      setManualMinutes('');
      setManualSynopsis('');
      setShowManualForm(false);
      if (onMoodChange) onMoodChange('excited');
      setFeedback({
        type: res?.duplicate ? 'info' : 'ok',
        text: res?.duplicate
          ? `«${created.title}» ya estaba en vuestra sala.`
          : `«${created?.title || manualTitle.trim()}» añadida a la sala.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err?.message === 'PRO_REQUIRED'
            ? 'Esta categoría requiere el plan Pro en la sala.'
            : err?.message || 'No se pudo guardar la ficha.',
      });
    } finally {
      setSavingManual(false);
    }
  }

  async function handleCreateList(event) {
    event.preventDefault();
    if (!supabase || !roomId || !newListName.trim()) return;

    setSavingList(true);
    setFeedback(null);

    try {
      const { data, error } = await supabase
        .from('lists')
        .insert({
          room_id: roomId,
          name: newListName.trim().slice(0, 48),
          description: newListDesc.trim().slice(0, 140) || null,
          created_by: currentUserId || null,
        })
        .select('id, room_id, name, description, is_default, created_at')
        .single();

      if (error) throw error;

      setRoomLists((prev) => [...prev, data]);
      setSelectedListId(data.id);
      setNewListName('');
      setNewListDesc('');
      setShowNewListForm(false);
      if (onMoodChange) onMoodChange('excited');
      setFeedback({ type: 'ok', text: `Lista «${data.name}» creada.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo crear la lista.' });
    } finally {
      setSavingList(false);
    }
  }

  async function handleConfirmDeleteList() {
    if (!supabase || !confirmDeleteListId) return;
    const target = roomLists.find((l) => l.id === confirmDeleteListId);
    if (!target) {
      setConfirmDeleteListId('');
      return;
    }

    setDeletingList(true);
    setFeedback(null);
    try {
      await supabase.from('list_items').delete().eq('list_id', target.id);
      const { error } = await supabase.from('lists').delete().eq('id', target.id);
      if (error) throw error;

      setRoomLists((prev) => prev.filter((l) => l.id !== target.id));
      setListLinks((prev) => prev.filter((lk) => lk.list_id !== target.id));
      if (selectedListId === target.id) setSelectedListId('all');
      setConfirmDeleteListId('');
      setFeedback({ type: 'ok', text: `Lista «${target.name}» eliminada.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo borrar la lista.' });
    } finally {
      setDeletingList(false);
    }
  }

  async function handleToggleItemInList(item, listId) {
    if (!supabase || !roomId) return;
    const key = `${item.id}_${listId}`;
    setTogglingLinkKey(key);

    try {
      const existing = listLinks.find(
        (lk) => lk.room_item_id === item.id && lk.list_id === listId
      );

      if (existing) {
        const { error } = await supabase.from('list_items').delete().eq('id', existing.id);
        if (error) throw error;
        setListLinks((prev) => prev.filter((lk) => lk.id !== existing.id));
      } else {
        const { data, error } = await supabase
          .from('list_items')
          .insert({
            room_id: roomId,
            list_id: listId,
            room_item_id: item.id,
            title: item.title,
            category: item.category,
            position: 0,
          })
          .select('id, room_id, list_id, room_item_id')
          .single();

        if (error) throw error;
        setListLinks((prev) => [...prev, data]);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo actualizar la ficha en la lista.',
      });
    } finally {
      setTogglingLinkKey('');
    }
  }

  function handleOpenReviewDrawer(itemId) {
    if (openReviewItemId === itemId) {
      setOpenReviewItemId('');
      return;
    }
    setOpenReviewItemId(itemId);
    setOpenListPickerItemId('');
    const existingMine = (reviewsByItem.get(itemId) || []).find(
      (r) => r.user_id === currentUserId
    );
    setReviewRating(existingMine ? Number(existingMine.rating) || 5 : 5);
    setReviewComment(existingMine?.comment || '');
  }

  async function handleSaveReview(event, item) {
    event.preventDefault();
    if (!supabase || !roomId || !currentUserId) return;

    const check = validateVerifiedReview(reviewComment);
    if (!check.isValid) {
      setFeedback({ type: 'error', text: check.reason });
      return;
    }

    setSavingReview(true);
    setFeedback(null);

    try {
      const existingMine = (reviewsByItem.get(item.id) || []).find(
        (r) => r.user_id === currentUserId
      );

      let query;
      if (existingMine?.id) {
        query = supabase
          .from('item_reviews')
          .update({
            rating: reviewRating,
            comment: reviewComment.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingMine.id)
          .select('*')
          .single();
      } else {
        query = supabase
          .from('item_reviews')
          .insert({
            room_id: roomId,
            room_item_id: item.id,
            user_id: currentUserId,
            rating: reviewRating,
            comment: reviewComment.trim(),
          })
          .select('*')
          .single();
      }

      const { data, error } = await query;
      if (error) throw error;

      if (onReviewSaved) onReviewSaved(data);
      if (onMoodChange) onMoodChange('excited');
      setFeedback({
        type: 'ok',
        text: `Reseña verificada guardada para «${item.title}».`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo guardar la reseña verificada.',
      });
    } finally {
      setSavingReview(false);
    }
  }

  async function handleStatusChange(item, nextStatus) {
    if (!supabase || item.status === nextStatus) return;
    setBusyId(item.id);
    setFeedback(null);

    try {
      const updates = {
        status: nextStatus,
        completed_at: nextStatus === 'completed' ? new Date().toISOString() : null,
      };

      const { data, error } = await supabase
        .from('room_items')
        .update(updates)
        .eq('id', item.id)
        .select(
          'id, room_id, catalog_id, category, title, year, duration_minutes, synopsis, custom_tags, primary_link, status, created_at, added_by'
        )
        .single();

      if (error) throw error;
      if (onItemUpdated) onItemUpdated(data);
      if (nextStatus === 'completed' && onMoodChange) onMoodChange('excited');
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo actualizar el estado.' });
    } finally {
      setBusyId('');
    }
  }

  async function handleRemoveItem(item) {
    if (!activeRoom || !item?.id) return;
    setBusyId(item.id);
    setFeedback(null);

    try {
      await apiFetch('/api/items', {
        method: 'DELETE',
        body: {
          room_id: activeRoom.id,
          item_id: item.id,
        },
      });

      setListLinks((prev) => prev.filter((lk) => lk.room_item_id !== item.id));
      if (onItemRemoved) onItemRemoved(item.id);
      setFeedback({ type: 'ok', text: `«${item.title}» eliminada de la sala.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'No se pudo quitar la ficha.' });
    } finally {
      setBusyId('');
    }
  }

  const listPendingDelete = roomLists.find((l) => l.id === confirmDeleteListId) || null;

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">
            Colección de la sala ({filteredItems.length}/{items.length})
          </h2>
          <p className="panel-subtitle">
            Filtra por estado o lista, marca lo que vais viendo y deja vuestras reseñas.
          </p>
        </div>

        <div className="hero-actions">
          {activeRoom && (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setShowNewListForm((v) => !v);
                  setShowManualForm(false);
                }}
              >
                {showNewListForm ? 'Cerrar lista' : '+ Nueva lista'}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setShowManualForm((v) => !v);
                  setShowNewListForm(false);
                }}
              >
                {showManualForm ? 'Cerrar ficha' : '+ Añadir ficha'}
              </button>
            </>
          )}
          <button
            type="button"
            className="mini-btn"
            onClick={onRefreshItems}
            disabled={loading || !activeRoom}
          >
            {loading ? 'Cargando…' : 'Refrescar'}
          </button>
        </div>
      </div>

      {activeRoom && items.length > 0 && (
        <div className="rooms-stats-strip">
          <button
            type="button"
            className={`rooms-stat-pill ${statusFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <span className="rooms-stat-num">{items.length}</span>
            <span className="rooms-stat-label">Total</span>
          </button>
          <button
            type="button"
            className={`rooms-stat-pill ${statusFilter === 'pending' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <span className="rooms-stat-num">{counts.pending}</span>
            <span className="rooms-stat-label">Pendientes</span>
          </button>
          <button
            type="button"
            className={`rooms-stat-pill ${statusFilter === 'in_progress' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('in_progress')}
          >
            <span className="rooms-stat-num">{counts.inProgress}</span>
            <span className="rooms-stat-label">En curso</span>
          </button>
          <button
            type="button"
            className={`rooms-stat-pill ${statusFilter === 'completed' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('completed')}
          >
            <span className="rooms-stat-num">{counts.completed}</span>
            <span className="rooms-stat-label">Completadas</span>
          </button>
        </div>
      )}

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {errorText && (
        <div className="form-alert is-error" role="alert">
          {errorText}
        </div>
      )}

      {showNewListForm && activeRoom && (
        <form className="auth-form custom-list-box" onSubmit={handleCreateList}>
          <div className="rooms-forms-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="new-list-name">
                Nombre de la lista
              </label>
              <input
                id="new-list-name"
                type="text"
                className="field-input"
                placeholder="Ej. Maratón Studio Ghibli"
                maxLength={48}
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="new-list-desc">
                Descripción (opcional)
              </label>
              <input
                id="new-list-desc"
                type="text"
                className="field-input"
                placeholder="Ej. Para ver los domingos con manta"
                maxLength={140}
                value={newListDesc}
                onChange={(e) => setNewListDesc(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={savingList}>
            {savingList ? 'Creando lista…' : 'Guardar lista'}
          </button>
        </form>
      )}

      {showManualForm && activeRoom && (
        <form className="auth-form custom-list-box" onSubmit={handleCreateManualItem}>
          <div className="rooms-forms-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="manual-title">
                Título
              </label>
              <input
                id="manual-title"
                type="text"
                className="field-input"
                placeholder="Ej. Picnic en el parque"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="manual-cat">
                Categoría
              </label>
              <select
                id="manual-cat"
                className="field-input"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rooms-forms-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="manual-mins">
                Duración estimada (minutos)
              </label>
              <input
                id="manual-mins"
                type="number"
                min="1"
                className="field-input"
                placeholder="Ej. 120"
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="manual-notes">
                Nota o descripción corta
              </label>
              <input
                id="manual-notes"
                type="text"
                className="field-input"
                placeholder="Detalles para acordaros"
                value={manualSynopsis}
                onChange={(e) => setManualSynopsis(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={savingManual}>
            {savingManual ? 'Guardando…' : 'Guardar en la sala'}
          </button>
        </form>
      )}

      {!activeRoom ? (
        <div className="form-alert is-info">
          Crea o selecciona una sala arriba para empezar a guardar películas, series o planes.
        </div>
      ) : (
        <>
          <div className="lists-strip">
            <span className="lists-strip-label">Listas:</span>
            <button
              type="button"
              className={`chip chip-btn ${selectedListId === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                setSelectedListId('all');
                setConfirmDeleteListId('');
              }}
            >
              Todas ({items.length})
            </button>
            {roomLists.map((lst) => {
              const count = listLinks.filter((lk) => lk.list_id === lst.id).length;
              return (
                <button
                  key={lst.id}
                  type="button"
                  className={`chip chip-btn ${selectedListId === lst.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setSelectedListId(lst.id);
                    setConfirmDeleteListId('');
                  }}
                  title={lst.description || lst.name}
                >
                  {lst.name} ({count})
                </button>
              );
            })}
            {selectedListId !== 'all' && !confirmDeleteListId && (
              <button
                type="button"
                className="mini-btn is-danger"
                onClick={() => setConfirmDeleteListId(selectedListId)}
              >
                Eliminar lista
              </button>
            )}
          </div>

          {listPendingDelete && (
            <div className="form-alert is-error" role="alert">
              <span>
                ¿Seguro que quieres eliminar la lista «{listPendingDelete.name}»? Las fichas
                seguirán guardadas en «Todas», pero la lista se borrará.
              </span>
              <div className="hero-actions" style={{ marginTop: '8px' }}>
                <button
                  type="button"
                  className="mini-btn is-danger"
                  disabled={deletingList}
                  onClick={handleConfirmDeleteList}
                >
                  {deletingList ? 'Eliminando…' : 'Sí, eliminar lista'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={deletingList}
                  onClick={() => setConfirmDeleteListId('')}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <div className="filter-pills">
            <select
              aria-label="Filtrar por categoría"
              className="field-input inline-cat-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">Todas las categorías</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <p className="panel-subtitle">
              {items.length === 0
                ? 'Esta sala todavía está vacía. Añade películas o series desde el Catálogo o pulsa «+ Añadir ficha».'
                : 'No hay fichas con este filtro. Prueba otro estado o categoría.'}
            </p>
          ) : (
            <div className="search-results">
              {filteredItems.map((item) => {
                const itemReviews = reviewsByItem.get(item.id) || [];
                const avgRating = itemReviews.length
                  ? (
                      itemReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) /
                      itemReviews.length
                    ).toFixed(1)
                  : null;
                const itemLists = listLinks.filter((lk) => lk.room_item_id === item.id);
                const isReviewOpen = openReviewItemId === item.id;
                const isPickerOpen = openListPickerItemId === item.id;

                return (
                  <article key={item.id} className="search-result-item">
                    <div className="search-result-header">
                      <div>
                        <div className="search-result-title">{item.title}</div>
                        <div className="search-result-meta">
                          {getCategoryLabel(item.category)}
                          {item.year ? ` · ${item.year}` : ''}
                          {item.duration_minutes ? ` · ${item.duration_minutes} min` : ''}
                          {avgRating ? ` · ★ ${avgRating} (${itemReviews.length})` : ''}
                        </div>
                      </div>

                      <div className="item-card-controls">
                        {roomLists.length > 0 && (
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => {
                              setOpenListPickerItemId(isPickerOpen ? '' : item.id);
                              setOpenReviewItemId('');
                            }}
                          >
                            Listas ({itemLists.length})
                          </button>
                        )}

                        <button
                          type="button"
                          className={`mini-btn ${isReviewOpen ? 'is-equipped-btn' : ''}`}
                          onClick={() => handleOpenReviewDrawer(item.id)}
                        >
                          {itemReviews.length > 0
                            ? `Reseñas (${itemReviews.length})`
                            : 'Opinar'}
                        </button>

                        {STATUS_OPTIONS.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            className={`mini-btn ${item.status === st.id ? 'is-equipped-btn' : ''}`}
                            disabled={busyId === item.id}
                            onClick={() => handleStatusChange(item, st.id)}
                          >
                            {st.label}
                          </button>
                        ))}

                        <button
                          type="button"
                          className="mini-btn is-danger"
                          disabled={busyId === item.id}
                          onClick={() => handleRemoveItem(item)}
                        >
                          {busyId === item.id ? 'Quitando…' : 'Quitar'}
                        </button>
                      </div>
                    </div>

                    {item.synopsis && (
                      <p className="search-result-synopsis">{item.synopsis}</p>
                    )}

                    {isPickerOpen && roomLists.length > 0 && (
                      <div className="item-drawer-box">
                        <div className="field-label">Asignar «{item.title}» a listas:</div>
                        <div className="filter-pills">
                          {roomLists.map((lst) => {
                            const active = itemLists.some((lk) => lk.list_id === lst.id);
                            const key = `${item.id}_${lst.id}`;
                            return (
                              <button
                                key={lst.id}
                                type="button"
                                className={`chip chip-btn ${active ? 'is-active' : ''}`}
                                disabled={togglingLinkKey === key}
                                onClick={() => handleToggleItemInList(item, lst.id)}
                              >
                                {active ? `✓ ${lst.name}` : `+ ${lst.name}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {isReviewOpen && (
                      <div className="item-drawer-box">
                        <div className="panel-header-row">
                          <span className="field-label">
                            Reseñas verificadas · {item.title}
                          </span>
                          <span className="search-result-meta">
                            Mínimo {MIN_REVIEW_WORDS} palabras reales
                          </span>
                        </div>

                        {itemReviews.length > 0 && (
                          <div className="reviews-list">
                            {itemReviews.map((rev) => (
                              <div key={rev.id} className="review-entry">
                                <div className="review-entry-head">
                                  <strong>
                                    {rev.user_id === currentUserId ? 'Tu reseña' : 'Miembro de sala'}
                                  </strong>
                                  <span className="review-stars-badge">
                                    ★ {Number(rev.rating).toFixed(1)} · Verificada
                                  </span>
                                </div>
                                <p className="review-entry-text">{rev.comment}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          className="auth-form"
                          onSubmit={(e) => handleSaveReview(e, item)}
                        >
                          <div className="rating-stars-row">
                            <span className="field-label">Tu nota:</span>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                className={`mini-btn ${reviewRating >= star ? 'is-equipped-btn' : ''}`}
                                onClick={() => setReviewRating(star)}
                              >
                                ★ {star}
                              </button>
                            ))}
                          </div>

                          <textarea
                            className="field-input review-textarea"
                            rows={3}
                            placeholder="¿Qué te ha parecido? Cuenta qué te gustó o qué sensación te dejó (mínimo 10 palabras reales)..."
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                          />

                          <div className="review-footer-row">
                            <span
                              className={`username-status ${
                                reviewAnalysis.isValid ? 'is-available' : 'is-checking'
                              }`}
                            >
                              {reviewAnalysis.validWordCount}/{MIN_REVIEW_WORDS} palabras ·{' '}
                              {reviewAnalysis.reason}
                            </span>

                            <button
                              type="submit"
                              className="btn-primary"
                              disabled={savingReview || !reviewAnalysis.isValid}
                            >
                              {savingReview ? 'Guardando…' : 'Guardar reseña verificada'}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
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