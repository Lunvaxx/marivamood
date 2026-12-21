import { useCallback, useState } from 'react';
import { apiFetch } from '../lib/api.js';

export default function AdminPanel({
  currentUserId,
  onCurrentUserProChanged,
  onRoomsChanged,
}) {
  const [query, setQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const runSearch = useCallback(async (rawTerm = '') => {
    const term = String(rawTerm || '').trim();
    setFeedback(null);

    if (!term) {
      setHasSearched(false);
      setUsers([]);
      setRooms([]);
      return;
    }

    setLoading(true);
    setHasSearched(true);

    try {
      const params = new URLSearchParams({ q: term });
      const data = await apiFetch(`/api/admin?${params.toString()}`);

      setUsers(Array.isArray(data?.users) ? data.users : []);
      setRooms(Array.isArray(data?.rooms) ? data.rooms : []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudieron cargar los datos de administración.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  function handleSearchSubmit(event) {
    event.preventDefault();
    runSearch(query);
  }

  async function handleToggleUserPro(targetUser) {
    if (!targetUser) return;
    const nextPro = !targetUser.is_pro;
    setBusyId(targetUser.id);
    setFeedback(null);

    try {
      const res = await apiFetch('/api/admin', {
        method: 'POST',
        body: {
          action: 'set_user_pro',
          user_id: targetUser.id,
          is_pro: nextPro,
        },
      });

      if (targetUser.id === currentUserId && onCurrentUserProChanged) {
        onCurrentUserProChanged(nextPro);
      }
      if (onRoomsChanged) await onRoomsChanged();

      await runSearch(query);
      setFeedback({
        type: 'ok',
        text:
          res?.message ||
          (nextPro
            ? `Premium activado para @${targetUser.username || targetUser.display_name}.`
            : `Premium desactivado para @${targetUser.username || targetUser.display_name}.`),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo actualizar el estado Pro del usuario.',
      });
    } finally {
      setBusyId('');
    }
  }

  async function handleToggleRoomPro(room) {
    if (!room) return;
    const nextPro = !room.is_pro;
    setBusyId(room.id);
    setFeedback(null);

    try {
      const res = await apiFetch('/api/admin', {
        method: 'POST',
        body: {
          action: 'update_room',
          room_id: room.id,
          is_pro: nextPro,
        },
      });

      if (onRoomsChanged) await onRoomsChanged();
      await runSearch(query);
      setFeedback({
        type: 'ok',
        text: res?.message || `Sala «${room.name}» actualizada a ${nextPro ? 'Pro' : 'Gratis'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo actualizar la sala.',
      });
    } finally {
      setBusyId('');
    }
  }

  async function handleDeleteRoom(room) {
    if (!room) return;
    const confirmed = window.confirm(
      `¿Eliminar definitivamente la sala «${room.name}» (${room.invite_code})?`
    );
    if (!confirmed) return;

    setBusyId(room.id);
    setFeedback(null);

    try {
      const res = await apiFetch('/api/admin', {
        method: 'POST',
        body: {
          action: 'delete_room',
          room_id: room.id,
        },
      });

      if (onRoomsChanged) await onRoomsChanged();
      await runSearch(query);
      setFeedback({
        type: 'ok',
        text: res?.message || `Sala «${room.name}» eliminada.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo eliminar la sala.',
      });
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Administración · Premium y salas</h2>
          <p className="panel-subtitle">
            Al activar Premium a una persona concreta, todas las salas en las que participe
            (o cree en el futuro) pasan automáticamente a Pro.
          </p>
        </div>
      </div>

      <form className="search-bar-row" onSubmit={handleSearchSubmit}>
        <input
          type="text"
          className="field-input"
          placeholder="Buscar por @usuario, nombre, sala o código..."
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (!val.trim()) {
              setHasSearched(false);
              setUsers([]);
              setRooms([]);
              setFeedback(null);
            }
          }}
        />
        <button type="submit" className="btn-primary" disabled={loading || !query.trim()}>
          {loading ? 'Buscando…' : 'Buscar'}
        </button>
      </form>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {!hasSearched ? (
        <p className="panel-subtitle">
          Introduce un <strong>@usuario</strong>, nombre o código de sala para ver sus datos y
          gestionar su plan.
        </p>
      ) : (
        <>
          <div className="category-group-label">USUARIOS ({users.length})</div>
          {users.length === 0 ? (
            <p className="panel-subtitle">No hay usuarios que coincidan con la búsqueda.</p>
          ) : (
            <div className="search-results">
              {users.map((u) => (
                <div key={u.id} className="search-result-item">
                  <div className="search-result-header">
                    <div>
                      <div className="search-result-title">
                        {u.display_name || u.username || 'Sin nombre'}{' '}
                        {u.username ? `(@${u.username})` : ''}
                      </div>
                      <div className="search-result-meta">
                        Rol: {u.role || 'user'} · Plan: {u.is_pro ? 'Pro' : 'Gratis'}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`mini-btn ${u.is_pro ? 'is-equipped-btn' : ''}`}
                      disabled={busyId === u.id}
                      onClick={() => handleToggleUserPro(u)}
                    >
                      {busyId === u.id
                        ? 'Actualizando…'
                        : u.is_pro
                          ? 'Quitar Pro'
                          : 'Activar Pro'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="category-group-label">SALAS ({rooms.length})</div>
          {rooms.length === 0 ? (
            <p className="panel-subtitle">No hay salas asociadas a esta búsqueda.</p>
          ) : (
            <div className="search-results">
              {rooms.map((r) => (
                <div key={r.id} className="search-result-item">
                  <div className="search-result-header">
                    <div>
                      <div className="search-result-title">{r.name}</div>
                      <div className="search-result-meta">
                        Código: {r.invite_code} · {r.is_pro ? 'Pro' : 'Gratis'} (máx.{' '}
                        {r.max_members || 2} miembros)
                      </div>
                    </div>

                    <div className="hero-actions">
                      <button
                        type="button"
                        className={`mini-btn ${r.is_pro ? 'is-equipped-btn' : ''}`}
                        disabled={busyId === r.id}
                        onClick={() => handleToggleRoomPro(r)}
                      >
                        {busyId === r.id
                          ? 'Actualizando…'
                          : r.is_pro
                            ? 'Pasar a Gratis'
                            : 'Pasar a Pro'}
                      </button>

                      <button
                        type="button"
                        className="mini-btn is-danger"
                        disabled={busyId === r.id}
                        onClick={() => handleDeleteRoom(r)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}