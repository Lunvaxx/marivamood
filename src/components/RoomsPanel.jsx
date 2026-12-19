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
  onRefreshRooms,
  onRoomCreated,
  onRoomJoined,
  onMoodChange,
}) {
  const [roomName, setRoomName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [copiedId, setCopiedId] = useState('');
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
        text: `Sala «${data.name}» creada. Código para invitar: ${data.invite_code}.`,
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
            ? `Ya estabas dentro de «${data.room_name}». La hemos seleccionado.`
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

  async function handleCopyCode(room) {
    try {
      await navigator.clipboard.writeText(room.invite_code);
      setCopiedId(room.id);
      setFeedback({
        type: 'ok',
        text: `Código ${room.invite_code} copiado al portapapeles.`,
      });
      setTimeout(() => {
        setCopiedId((prev) => (prev === room.id ? '' : prev));
      }, 2000);
    } catch {
      setFeedback({
        type: 'info',
        text: `Copia manualmente este código: ${room.invite_code}`,
      });
    }
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Tus salas</h2>
          <p className="panel-subtitle">
            Crea tu propia sala o únete con un código de invitación de 8 caracteres para guardar
            fichas y probar la IA sobre esa sala.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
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
            return (
              <article
                key={room.id}
                className={`room-tile ${isActive ? 'is-active' : ''}`}
              >
                <div className="room-tile-top">
                  <button
                    type="button"
                    className="room-select-btn"
                    onClick={() => onSelectRoom(room.id)}
                  >
                    <span className="room-tile-name">{room.name}</span>
                    <span className="room-tile-meta">
                      {room.member_role === 'owner' ? 'Propietario/a' : 'Miembro'} ·{' '}
                      {room.is_pro ? 'Pro' : 'Gratis'} · Máx. {room.max_members}
                    </span>
                  </button>
                  {isActive && <span className="status-pill is-ok">Activa</span>}
                </div>

                <div className="room-code-row">
                  <span className="room-code-badge">
                    Código: <strong>{room.invite_code}</strong>
                  </span>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => handleCopyCode(room)}
                  >
                    {copiedId === room.id ? 'Copiado ✓' : 'Copiar'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        !loading && (
          <div className="form-alert is-info">
            Todavía no formas parte de ninguna sala. Crea una ahora o introduce el código de una
            que te hayan compartido.
          </div>
        )
      )}

      <div className="rooms-forms-grid">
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

        <form className="auth-form" onSubmit={handleJoinRoom} noValidate>
          <div className="field-group">
            <label className="field-label" htmlFor="join-room-code">
              Unirse con código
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
      </div>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}
    </section>
  );
}