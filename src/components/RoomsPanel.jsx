import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

function mapJoinError(payload) {
  const code = payload?.error || 'JOIN_FAILED';
  if (code === 'INVALID_CODE') return 'Introduce un código de invitación válido.';
  if (code === 'ROOM_NOT_FOUND') return 'No existe ninguna sala con ese código.';
  if (code === 'ROOM_FULL') {
    return `Esa sala ya está llena (máximo ${payload?.max_members || 2} miembros).`;
  }
  if (code === 'NOT_AUTHENTICATED') return 'Tu sesión no está activa. Vuelve a entrar.';
  return 'No se pudo unir a la sala. Inténtalo de nuevo.';
}

export default function RoomsPanel({
  rooms,
  activeRoom,
  loading,
  errorText,
  themeMode,
  paletteId,
  onSelectRoom,
  onEnterRoom,
  onRefreshRooms,
  onRoomCreated,
  onRoomJoined,
  onMoodChange,
}) {
  const [roomName, setRoomName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function handleCreateRoom(event) {
    event.preventDefault();
    if (!supabase) return;

    const cleanName = roomName.trim();
    if (!cleanName || cleanName.length > 60) {
      setFeedback({ type: 'error', text: 'Pon un nombre de entre 1 y 60 caracteres.' });
      return;
    }

    setCreating(true);
    setFeedback(null);

    try {
      const { data, error } = await supabase.rpc('create_room', {
        p_name: cleanName,
        p_theme_mode: themeMode === 'day' ? 'day' : 'night',
        p_palette_id: paletteId || 'lavender',
        p_slime_color: paletteId || 'lavender',
      });

      if (error) throw error;
      if (!data?.id) throw new Error('No se recibió la sala creada.');

      setRoomName('');
      setFeedback({
        type: 'ok',
        text: `Sala «${data.name}» creada. Código: ${data.invite_code}.`,
      });
      if (onRoomCreated) onRoomCreated(data);
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.message || 'No se pudo crear la sala.',
      });
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinRoom(event) {
    event.preventDefault();
    if (!supabase) return;

    const cleanCode = inviteCode.trim().toUpperCase();
    if (!cleanCode) {
      setFeedback({ type: 'error', text: 'Escribe el código de invitación de la sala.' });
      return;
    }

    setJoining(true);
    setFeedback(null);

    try {
      const { data, error } = await supabase.rpc('join_room_by_code', {
        p_code: cleanCode,
      });

      if (error) throw error;
      if (!data?.ok) {
        setFeedback({ type: 'error', text: mapJoinError(data) });
        if (onMoodChange) onMoodChange('sleepy');
        return;
      }

      setInviteCode('');
      setFeedback({
        type: 'ok',
        text:
          data.status === 'already_member'
            ? `Ya estabas dentro de «${data.room_name}».`
            : `Te has unido a «${data.room_name}».`,
      });
      if (onRoomJoined) await onRoomJoined(data.room_id);
      if (onMoodChange) onMoodChange('excited');
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.message || 'No se pudo comprobar el código de sala.',
      });
      if (onMoodChange) onMoodChange('sleepy');
    } finally {
      setJoining(false);
    }
  }

  function handleActivateClick(event, room) {
    event.stopPropagation();
    if (onSelectRoom) onSelectRoom(room.id);
    setFeedback({
      type: 'ok',
      text: `Sala «${room.name}» activada como destino para el Catálogo.`,
    });
  }

  return (
    <>
      <section className="liquid-card panel-card">
        <div className="panel-header-row">
          <div>
            <h3 className="panel-title">Unirse o crear una sala</h3>
            <p className="panel-subtitle">
              Introduce un código de invitación para entrar en una sala compartida o crea la tuya.
            </p>
          </div>
        </div>

        <div className="rooms-forms-grid">
          <form className="auth-form" onSubmit={handleJoinRoom} noValidate>
            <div className="field-group">
              <label className="field-label" htmlFor="join-room-code">
                Tengo un código de sala
              </label>
              <div className="search-bar">
                <input
                  id="join-room-code"
                  type="text"
                  className="field-input code-input"
                  placeholder="EJ. AB12CD34"
                  maxLength={12}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  disabled={joining}
                />
                <button
                  type="submit"
                  className="btn-secondary"
                  disabled={joining || !inviteCode.trim()}
                >
                  {joining ? 'Entrando…' : 'Unirse'}
                </button>
              </div>
            </div>
          </form>

          <form className="auth-form" onSubmit={handleCreateRoom} noValidate>
            <div className="field-group">
              <label className="field-label" htmlFor="new-room-name">
                Crear sala nueva
              </label>
              <div className="search-bar">
                <input
                  id="new-room-name"
                  type="text"
                  className="field-input"
                  placeholder="Ej. Noches de peli"
                  maxLength={60}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  disabled={creating}
                />
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={creating || !roomName.trim()}
                >
                  {creating ? 'Creando…' : 'Crear'}
                </button>
              </div>
            </div>
          </form>
        </div>

        {feedback && (
          <div className={`form-alert is-${feedback.type}`} role="status">
            {feedback.text}
          </div>
        )}
      </section>

      <section className="liquid-card panel-card">
        <div className="panel-header-row">
          <div>
            <h3 className="panel-title">Tus salas ({rooms.length})</h3>
            <p className="panel-subtitle">
              Pulsa en una sala para entrar y ver sus fichas, participantes y chat. Usa{' '}
              <strong>Activar</strong> para elegir en cuál se guardan los títulos del Catálogo.
            </p>
          </div>

          <button
            type="button"
            className="mini-btn"
            onClick={onRefreshRooms}
            disabled={loading}
          >
            {loading ? 'Actualizando…' : 'Recargar'}
          </button>
        </div>

        {errorText && (
          <div className="form-alert is-error" role="status">
            {errorText}
          </div>
        )}

        {rooms.length > 0 ? (
          <div className="rooms-grid">
            {rooms.map((room) => {
              const isActive = activeRoom?.id === room.id;
              const membersCount = Number(room.member_count) || 1;
              const maxMembers = Number(room.max_members) || (room.is_pro ? 10 : 2);

              return (
                <article
                  key={room.id}
                  role="button"
                  tabIndex={0}
                  className={`room-tile room-entry-card ${isActive ? 'is-active' : ''}`}
                  onClick={() => onEnterRoom && onEnterRoom(room.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (onEnterRoom) onEnterRoom(room.id);
                    }
                  }}
                >
                  <div className="room-tile-top">
                    <div className="room-select-btn">
                      <span className="room-tile-name">
                        {room.name} {room.is_pro ? '· Pro' : ''}
                      </span>
                      <span className="room-tile-meta">
                        {membersCount}/{maxMembers}{' '}
                        {membersCount === 1 ? 'participante' : 'participantes'} ·{' '}
                        {room.member_role === 'owner' ? 'Propietario/a' : 'Miembro'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={`mini-btn room-activate-btn ${isActive ? 'is-equipped-btn' : ''}`}
                      onClick={(e) => handleActivateClick(e, room)}
                      title={
                        isActive
                          ? 'Esta es tu sala activa para el Catálogo'
                          : 'Activar esta sala para guardar películas y series en ella'
                      }
                    >
                      {isActive ? 'Activa ✓' : 'Activar'}
                    </button>
                  </div>

                  <div className="room-tile-footer">
                    <span className="room-enter-hint">Pulsa en la tarjeta para entrar →</span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          !loading && (
            <div className="form-alert is-info">
              Todavía no formas parte de ninguna sala. Crea una arriba o únete con un código.
            </div>
          )
        )}
      </section>
    </>
  );
}