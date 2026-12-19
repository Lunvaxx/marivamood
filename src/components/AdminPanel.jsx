import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.js';

export default function AdminPanel({
  currentUserId,
  onCurrentUserProChanged,
  onRoomsChanged,
  onBackToCabin,
}) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [feedback, setFeedback] = useState(null);

  const loadData = useCallback(async (queryText = '') => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (queryText.trim()) params.set('q', queryText.trim());
      const res = await apiFetch(`/api/admin?${params.toString()}`);
      setUsers(res.users || []);
      setRooms(res.rooms || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo cargar el panel de administración.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData('');
  }, [loadData]);

  async function handleSearch(event) {
    event.preventDefault();
    await loadData(search);
  }

  async function handleToggleUserPro(user) {
    const nextPro = !user.is_pro;
    setBusyKey(`user:${user.id}`);
    setFeedback(null);

    try {
      const res = await apiFetch('/api/admin', {
        method: 'POST',
        body: {
          action: 'set_user_pro',
          user_id: user.id,
          is_pro: nextPro,
        },
      });

      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, is_pro: res.user.is_pro } : u))
      );
      setFeedback({ type: 'ok', text: res.message });

      if (user.id === currentUserId && onCurrentUserProChanged) {
        onCurrentUserProChanged(res.user.is_pro);
      }
      if (onRoomsChanged) await onRoomsChanged();
      await loadData(search);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo actualizar el Premium del usuario.',
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleToggleRoomPro(room) {
    const nextPro = !room.is_pro;
    setBusyKey(`room:${room.id}`);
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

      setRooms((prev) =>
        prev.map((r) => (r.id === room.id ? { ...r, is_pro: res.room.is_pro } : r))
      );
      setFeedback({ type: 'ok', text: res.message });
      if (onRoomsChanged) await onRoomsChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo actualizar la sala.',
      });
    } finally {
      setBusyKey('');
    }
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Administración · Premium y salas</h2>
          <p className="panel-subtitle">
            Al activar Premium a una persona concreta, todas las salas en las que participe (o
            cree en el futuro) pasan automáticamente a Pro.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={onBackToCabin}>
          Volver a la cabaña
        </button>
      </div>

      <form className="search-bar" onSubmit={handleSearch}>
        <input
          type="text"
          className="field-input"
          placeholder="Buscar por @usuario (ej. lunvaxx)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Buscando…' : 'Buscar'}
        </button>
      </form>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      <div className="search-results">
        <div className="category-group-label">Usuarios ({users.length})</div>
        {users.map((u) => {
          const busy = busyKey === `user:${u.id}`;
          return (
            <div key={u.id} className="search-result-item">
              <div className="search-result-header">
                <div>
                  <div className="search-result-title">
                    {u.username ? `@${u.username}` : 'Sin @usuario'}{' '}
                    {u.display_name ? `(${u.display_name})` : ''}
                  </div>
                  <div className="search-result-meta">
                    Rol: {u.role} · {u.is_pro ? 'Premium activo' : 'Plan Gratis'}
                  </div>
                </div>
                <button
                  type="button"
                  className={u.is_pro ? 'mini-btn is-danger' : 'mini-btn'}
                  disabled={busy}
                  onClick={() => handleToggleUserPro(u)}
                >
                  {busy
                    ? 'Guardando…'
                    : u.is_pro
                      ? 'Quitar Premium'
                      : 'Dar Premium'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="search-results">
        <div className="category-group-label">Salas ({rooms.length})</div>
        {rooms.map((r) => {
          const busy = busyKey === `room:${r.id}`;
          return (
            <div key={r.id} className="search-result-item">
              <div className="search-result-header">
                <div>
                  <div className="search-result-title">
                    {r.name} · <code>{r.invite_code}</code>
                  </div>
                  <div className="search-result-meta">
                    {r.is_pro ? 'Sala Pro' : 'Sala Gratis'} · Máx. {r.max_members} miembros
                  </div>
                </div>
                <button
                  type="button"
                  className={r.is_pro ? 'mini-btn is-danger' : 'mini-btn'}
                  disabled={busy}
                  onClick={() => handleToggleRoomPro(r)}
                >
                  {busy ? '…' : r.is_pro ? 'Pasar a Gratis' : 'Activar Pro en sala'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}