import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

function getInitials(member) {
  const base = (member.display_name || member.username || 'U').replace(/^@/, '').trim();
  return base.slice(0, 2).toUpperCase();
}

export default function RoomHubCard({
  activeRoom,
  isDefaultActiveRoom = false,
  currentUserId,
  onActivateRoom,
  onRoomUpdated,
  onRoomLeft,
  onMoodChange,
}) {
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const [copiedType, setCopiedType] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [savingName, setSavingName] = useState(false);

  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState(null);

  const isOwner = Boolean(
    activeRoom &&
      currentUserId &&
      (activeRoom.owner_id === currentUserId ||
        activeRoom.created_by === currentUserId ||
        activeRoom.member_role === 'owner')
  );

  const loadMembers = useCallback(async () => {
    if (!supabase || !activeRoom?.id) {
      setMembers([]);
      return;
    }

    setMembersLoading(true);
    try {
      const { data: rows, error: memErr } = await supabase
        .from('room_members')
        .select('*')
        .eq('room_id', activeRoom.id);

      if (memErr) throw memErr;

      const memberRows = rows || [];
      const userIds = [...new Set(memberRows.map((r) => r.user_id).filter(Boolean))];

      let profilesMap = new Map();
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, username, display_name, is_pro')
          .in('id', userIds);

        profilesMap = new Map((profilesData || []).map((p) => [p.id, p]));
      }

      const merged = memberRows.map((row) => {
        const prof = profilesMap.get(row.user_id) || {};
        return {
          user_id: row.user_id,
          member_role:
            row.member_role ||
            row.role ||
            (row.user_id === activeRoom.owner_id || row.user_id === activeRoom.created_by
              ? 'owner'
              : 'member'),
          username: prof.username || '',
          display_name: prof.display_name || '',
          is_pro: Boolean(prof.is_pro),
        };
      });

      merged.sort((a, b) => {
        if (a.member_role === 'owner' && b.member_role !== 'owner') return -1;
        if (a.member_role !== 'owner' && b.member_role === 'owner') return 1;
        return 0;
      });

      setMembers(merged);
    } catch {
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [activeRoom?.id, activeRoom?.owner_id, activeRoom?.created_by]);

  useEffect(() => {
    setIsRenaming(false);
    setConfirmLeave(false);
    setConfirmDeleteRoom(false);
    setStatusFeedback(null);
    setDraftName(activeRoom?.name || '');
    loadMembers();
  }, [activeRoom?.id, activeRoom?.name, loadMembers]);

  if (!activeRoom) return null;

  async function handleCopy(type) {
    const code = activeRoom.invite_code || '';
    if (!code) return;

    const inviteUrl = `${window.location.origin}/?join=${encodeURIComponent(code)}`;
    const textToCopy = type === 'link' ? inviteUrl : code;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedType(type);
      setStatusFeedback({
        type: 'ok',
        text:
          type === 'link'
            ? 'Enlace directo de invitación copiado al portapapeles.'
            : `Código ${code} copiado al portapapeles.`,
      });
      window.setTimeout(() => setCopiedType(''), 2200);
    } catch {
      setStatusFeedback({
        type: 'info',
        text: type === 'link' ? `Enlace: ${inviteUrl}` : `Código: ${code}`,
      });
    }
  }

  async function handleRenameSubmit(e) {
    e.preventDefault();
    const cleanName = draftName.trim();
    if (!cleanName || cleanName === activeRoom.name) {
      setIsRenaming(false);
      return;
    }

    setSavingName(true);
    setStatusFeedback(null);
    try {
      const { data, error } = await supabase
        .from('rooms')
        .update({ name: cleanName })
        .eq('id', activeRoom.id)
        .select()
        .single();

      if (error) throw error;

      if (onRoomUpdated) {
        onRoomUpdated(data || { ...activeRoom, name: cleanName });
      }
      if (onMoodChange) onMoodChange('excited');
      setIsRenaming(false);
      setStatusFeedback({
        type: 'ok',
        text: `Nombre de la sala actualizado a «${cleanName}».`,
      });
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        text: err?.message || 'No se pudo cambiar el nombre de la sala.',
      });
    } finally {
      setSavingName(false);
    }
  }

  async function handleLeaveRoom() {
    if (!supabase || !currentUserId || isOwner) return;

    setLeaving(true);
    setStatusFeedback(null);
    try {
      const { error } = await supabase
        .from('room_members')
        .delete()
        .eq('room_id', activeRoom.id)
        .eq('user_id', currentUserId);

      if (error) throw error;

      if (onRoomLeft) onRoomLeft(activeRoom.id);
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        text: err?.message || 'No se pudo salir de la sala.',
      });
      setLeaving(false);
    }
  }

  async function handleDeleteRoom() {
    if (!supabase || !currentUserId || !isOwner) return;

    setDeletingRoom(true);
    setStatusFeedback(null);
    try {
      await supabase.from('list_items').delete().eq('room_id', activeRoom.id);
      await supabase.from('lists').delete().eq('room_id', activeRoom.id);
      await supabase.from('item_reviews').delete().eq('room_id', activeRoom.id);
      await supabase.from('room_messages').delete().eq('room_id', activeRoom.id);
      await supabase.from('room_items').delete().eq('room_id', activeRoom.id);
      await supabase.from('room_members').delete().eq('room_id', activeRoom.id);

      const { error } = await supabase
        .from('rooms')
        .delete()
        .eq('id', activeRoom.id);

      if (error) throw error;

      if (onRoomLeft) onRoomLeft(activeRoom.id);
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        text: err?.message || 'No se pudo eliminar la sala.',
      });
      setDeletingRoom(false);
    }
  }

  return (
    <section className="liquid-card panel-card room-hub-card">
      <div className="panel-header-row">
        <div>
          <div className="hero-eyebrow">
            Sala · {members.length}/{activeRoom.max_members || 2} participantes
          </div>

          {isRenaming ? (
            <form className="inline-rename-form" onSubmit={handleRenameSubmit}>
              <input
                type="text"
                className="text-input"
                value={draftName}
                maxLength={40}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Nuevo nombre de la sala"
                autoFocus
              />
              <button type="submit" className="btn-primary" disabled={savingName}>
                {savingName ? 'Guardando…' : 'Guardar'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setIsRenaming(false);
                  setDraftName(activeRoom.name);
                }}
              >
                Cancelar
              </button>
            </form>
          ) : (
            <h2 className="panel-title">
              {activeRoom.name} {activeRoom.is_pro ? '· Pro' : ''}
            </h2>
          )}
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className={`mini-btn ${isDefaultActiveRoom ? 'is-equipped-btn' : ''}`}
            onClick={() => onActivateRoom && onActivateRoom(activeRoom.id)}
          >
            {isDefaultActiveRoom ? 'Sala activa ✓' : 'Activar esta sala'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => handleCopy('code')}
          >
            {copiedType === 'code'
              ? '¡Código copiado!'
              : `Código: ${activeRoom.invite_code}`}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => handleCopy('link')}
          >
            {copiedType === 'link' ? '¡Enlace copiado!' : 'Copiar enlace'}
          </button>

          {isOwner && !isRenaming && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setIsRenaming(true);
                setConfirmDeleteRoom(false);
              }}
            >
              Renombrar
            </button>
          )}

          {isOwner && !confirmDeleteRoom && (
            <button
              type="button"
              className="mini-btn is-danger"
              onClick={() => {
                setConfirmDeleteRoom(true);
                setIsRenaming(false);
              }}
            >
              Eliminar sala
            </button>
          )}

          {!isOwner && !confirmLeave && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmLeave(true)}
            >
              Salir de sala
            </button>
          )}
        </div>
      </div>

      {confirmDeleteRoom && isOwner && (
        <div className="form-alert is-error" role="alert">
          <span>
            ¿Seguro que quieres eliminar la sala «{activeRoom.name}»? Se borrarán todas sus listas,
            fichas, mensajes y reseñas de forma permanente.
          </span>
          <div className="hero-actions" style={{ marginTop: '8px' }}>
            <button
              type="button"
              className="mini-btn is-danger"
              disabled={deletingRoom}
              onClick={handleDeleteRoom}
            >
              {deletingRoom ? 'Eliminando…' : 'Sí, eliminar sala'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={deletingRoom}
              onClick={() => setConfirmDeleteRoom(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {confirmLeave && !isOwner && (
        <div className="form-alert is-info">
          <span>
            ¿Seguro que quieres salir de «{activeRoom.name}»? Podrás volver a entrar con su
            código.
          </span>
          <div className="hero-actions" style={{ marginTop: '8px' }}>
            <button
              type="button"
              className="btn-primary"
              disabled={leaving}
              onClick={handleLeaveRoom}
            >
              {leaving ? 'Saliendo…' : 'Confirmar salida'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmLeave(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {statusFeedback && (
        <div className={`form-alert is-${statusFeedback.type}`} role="status">
          {statusFeedback.text}
        </div>
      )}

      <div className="members-strip">
        {membersLoading ? (
          <span className="wardrobe-item-meta">Cargando participantes…</span>
        ) : members.length === 0 ? (
          <span className="wardrobe-item-meta">
            Comparte el código <strong>{activeRoom.invite_code}</strong> o el enlace directo para
            invitar a tu pareja o amigos.
          </span>
        ) : (
          members.map((member) => {
            const label =
              member.display_name ||
              (member.username ? `@${member.username}` : 'Participante');
            const isMe = member.user_id === currentUserId;
            return (
              <div key={member.user_id} className="member-pill-card">
                <span className="member-avatar-dot">{getInitials(member)}</span>
                <div className="member-pill-text">
                  <span className="member-pill-name">
                    {label} {isMe ? '(Tú)' : ''}
                  </span>
                  <span className="member-pill-role">
                    {member.member_role === 'owner' ? 'Propietario/a' : 'Miembro'}
                    {member.is_pro ? ' · PRO' : ''}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}