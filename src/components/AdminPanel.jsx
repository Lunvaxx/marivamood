import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

export default function AdminPanel({
  currentUserId,
  onCurrentUserProChanged,
  onRoomsChanged,
  onBackToCabin,
}) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const runSearch = useCallback(async (rawTerm = '') => {
    if (!supabase) return;
    setLoading(true);
    setFeedback(null);

    try {
      const term = String(rawTerm || '').trim().replace(/^@+/, '');

      let usersQuery = supabase
        .from('profiles')
        .select('id, username, display_name, role, is_pro, created_at')
        .order('created_at', { ascending: false })
        .limit(40);

      if (term) {
        usersQuery = usersQuery.or(
          `username.ilike.%${term}%,display_name.ilike.%${term}%`
        );
      }

      const [usersRes, roomsRes] = await Promise.all([
        usersQuery,
        supabase
          .from('rooms')
          .select('id, name, invite_code, owner_id, is_pro, max_members, created_at')
          .order('created_at', { ascending: false })
          .limit(60),
      ]);

      if (usersRes.error) throw usersRes.error;
      if (roomsRes.error) throw roomsRes.error;

      const foundUsers = usersRes.data || [];
      const allRooms = roomsRes.data || [];

      if (!term) {
        setUsers(foundUsers);
        setRooms(allRooms);
        return;
      }

      const matchedUserIds = new Set(foundUsers.map((u) => u.id));
      let memberRoomIds = new Set();

      if (matchedUserIds.size > 0) {
        const { data: memRows } = await supabase
          .from('room_members')
          .select('room_id')
          .in('user_id', [...matchedUserIds]);

        memberRoomIds = new Set((memRows || []).map((m) => m.room_id));
      }

      const lowerTerm = term.toLowerCase();
      const filteredRooms = allRooms.filter(
        (r) =>
          (r.name && r.name.toLowerCase().includes(lowerTerm)) ||
          (r.invite_code && r.invite_code.toLowerCase().includes(lowerTerm)) ||
          matchedUserIds.has(r.owner_id) ||
          memberRoomIds.has(r.id)
      );

      setUsers(foundUsers);
      setRooms(filteredRooms);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudieron cargar los datos de administración.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch('');
  }, [runSearch]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    runSearch(query);
  }

  async function handleToggleUserPro(targetUser) {
    if (!supabase || !targetUser) return;
    const nextPro = !targetUser.is_pro;
    setBusyId(targetUser.id);
    setFeedback(null);

    try {
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ is_pro: nextPro })
        .eq('id', targetUser.id);

      if (profErr) throw profErr;

      // Buscar todas las salas en las que participa o es dueño
      const [{ data: memRows }, { data: ownedRows }] = await Promise.all([
        supabase
          .from('room_members')
          .select('room_id')
          .eq('user_id', targetUser.id),
        supabase
          .from('rooms')
          .select('id')
          .eq('owner_id', targetUser.id),
      ]);

      const affectedRoomIds = [
        ...new Set([
          ...(memRows || []).map((m) => m.room_id),
          ...(ownedRows || []).map((r) => r.id),
        ]),
      ];

      if (affectedRoomIds.length > 0) {
        if (nextPro) {
          const { error: roomUpdErr } = await supabase
            .from('rooms')
            .update({ is_pro: true, max_members: 10 })
            .in('id', affectedRoomIds);

          if (roomUpdErr) throw roomUpdErr;
        } else {
          // Si se quita Pro, degradar solo las salas donde no quede otro miembro Pro
          for (const rId of affectedRoomIds) {
            const { data: roomMembers } = await supabase
              .from('room_members')
              .select('user_id')
              .eq('room_id', rId);

            const memberIds = (roomMembers || []).map((m) => m.user_id);
            let anotherProExists = false;

            if (memberIds.length > 0) {
              const { data: proMembers } = await supabase
                .from('profiles')
                .select('id')
                .in('id', memberIds)
                .eq('is_pro', true);

              anotherProExists = (proMembers || []).length > 0;
            }

            if (!anotherProExists) {
              await supabase
                .from('rooms')
                .update({ is_pro: false, max_members: 2 })
                .eq('id', rId);
            }
          }
        }
      }

      if (targetUser.id === currentUserId && onCurrentUserProChanged) {
        onCurrentUserProChanged(nextPro);
      }
      if (onRoomsChanged) await onRoomsChanged();

      await runSearch(query);
      setFeedback({
        type: 'ok',
        text: nextPro
          ? `Premium activado para @${targetUser.username || targetUser.display_name} y sus salas.`
          : `Premium desactivado para @${targetUser.username || targetUser.display_name}.`,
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
    if (!supabase || !room) return;
    const nextPro = !room.is_pro;
    setBusyId(room.id);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from('rooms')
        .update({
          is_pro: nextPro,
          max_members: nextPro ? 10 : 2,
        })
        .eq('id', room.id);

      if (error) throw error;

      if (onRoomsChanged) await onRoomsChanged();
      await runSearch(query);
      setFeedback({
        type: 'ok',
        text: `Sala «${room.name}» actualizada a ${nextPro ? 'Pro' : 'Gratis'}.`,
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

        <button type="button" className="btn-secondary" onClick={onBackToCabin}>
          Volver a la cabaña
        </button>
      </div>

      <form className="search-bar-row" onSubmit={handleSearchSubmit}>
        <input
          type="text"
          className="field-input"
          placeholder="Buscar por @usuario, nombre, sala o código..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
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
        <p className="panel-subtitle">No hay salas que coincidan con la búsqueda.</p>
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
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}