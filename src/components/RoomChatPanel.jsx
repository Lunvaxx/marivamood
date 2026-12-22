import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

function formatMessageTime(isoDate) {
  if (!isoDate) return '';
  try {
    return new Date(isoDate).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function RoomChatPanel({
  room,
  currentUserId,
  notificationsEnabled = false,
  onEnableNotifications,
  onDisableNotifications,
  onMoodChange,
}) {
  const [messages, setMessages] = useState([]);
  const [profilesById, setProfilesById] = useState({});
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [notifFeedback, setNotifFeedback] = useState('');
  const listEndRef = useRef(null);

  const roomId = room?.id || '';

  const loadProfilesForIds = useCallback(async (ids) => {
    if (!supabase || !Array.isArray(ids) || ids.length === 0) return;
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return;

    const { data } = await supabase
      .from('profiles')
      .select('id, username, display_name')
      .in('id', unique);

    if (Array.isArray(data) && data.length > 0) {
      setProfilesById((prev) => {
        const next = { ...prev };
        for (const p of data) next[p.id] = p;
        return next;
      });
    }
  }, []);

  const loadMessages = useCallback(
    async ({ silent = false } = {}) => {
      if (!supabase || !roomId) {
        setMessages([]);
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
        setErrorText('');
      }

      try {
        const { data, error } = await supabase
          .from('room_messages')
          .select('id, room_id, user_id, content, created_at')
          .eq('room_id', roomId)
          .order('created_at', { ascending: true })
          .limit(120);

        if (error) throw error;

        const rows = data || [];
        setMessages(rows);
        await loadProfilesForIds(rows.map((m) => m.user_id));
      } catch (err) {
        if (!silent) {
          setErrorText(
            err?.message ||
              'No se pudo cargar el chat. Asegúrate de haber creado la tabla room_messages en Supabase.'
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [roomId, loadProfilesForIds]
  );

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (!supabase || !roomId) return undefined;

    const channel = supabase
      .channel(`room-chat-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const incoming = payload?.new;
          if (!incoming) return;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          loadProfilesForIds([incoming.user_id]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'room_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const removedId = payload?.old?.id;
          if (!removedId) return;
          setMessages((prev) => prev.filter((m) => m.id !== removedId));
        }
      )
      .subscribe();

    const pollId = window.setInterval(() => {
      loadMessages({ silent: true });
    }, 6000);

    return () => {
      window.clearInterval(pollId);
      supabase.removeChannel(channel);
    };
  }, [roomId, loadMessages, loadProfilesForIds]);

  useEffect(() => {
    if (listEndRef.current) {
      listEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  async function handleSendMessage(event) {
    if (event) event.preventDefault();
    if (!supabase || !roomId || !currentUserId) return;

    const clean = draft.trim();
    if (!clean || sending) return;

    setSending(true);
    setErrorText('');

    try {
      const { data, error } = await supabase
        .from('room_messages')
        .insert({
          room_id: roomId,
          user_id: currentUserId,
          content: clean.slice(0, 1500),
        })
        .select('id, room_id, user_id, content, created_at')
        .single();

      if (error) throw error;

      setDraft('');
      if (data) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.id) ? prev : [...prev, data]
        );
      }
      if (onMoodChange) onMoodChange('happy');
    } catch (err) {
      setErrorText(err?.message || 'No se pudo enviar el mensaje.');
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteMessage(msgId) {
    if (!supabase || !msgId) return;
    try {
      const { error } = await supabase
        .from('room_messages')
        .delete()
        .eq('id', msgId)
        .eq('user_id', currentUserId);

      if (error) throw error;
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    } catch (err) {
      setErrorText(err?.message || 'No se pudo borrar el mensaje.');
    }
  }

  async function handleToggleNotifClick() {
    setNotifFeedback('');
    if (notificationsEnabled) {
      if (onDisableNotifications) onDisableNotifications();
      setNotifFeedback('Notificaciones desactivadas en este dispositivo.');
      return;
    }

    if (onEnableNotifications) {
      const res = await onEnableNotifications();
      setNotifFeedback(
        res?.message ||
          (res?.ok
            ? 'Notificaciones activadas en este móvil/navegador.'
            : 'No se pudieron activar las notificaciones.')
      );
    }
  }

  function getAuthorName(uid) {
    if (uid === currentUserId) return 'Tú';
    const prof = profilesById[uid];
    if (!prof) return 'Participante';
    return prof.display_name || (prof.username ? `@${prof.username}` : 'Participante');
  }

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h3 className="panel-title">Chat de «{room?.name}»</h3>
          <p className="panel-subtitle">
            Hablad sobre qué ver hoy, comentad escenas o proponed planes en tiempo real.
          </p>
        </div>

        <button
          type="button"
          className={`mini-btn ${notificationsEnabled ? 'is-equipped-btn' : ''}`}
          onClick={handleToggleNotifClick}
        >
          {notificationsEnabled ? 'Avisos activos ✓' : 'Activar notificaciones'}
        </button>
      </div>

      {notifFeedback && (
        <div className="form-alert is-info" role="status">
          {notifFeedback}
        </div>
      )}

      {errorText && (
        <div className="form-alert is-error" role="alert">
          {errorText}
        </div>
      )}

      <div className="room-chat-box">
        {loading ? (
          <p className="panel-subtitle">Cargando mensajes de la sala…</p>
        ) : messages.length === 0 ? (
          <div className="room-chat-empty">
            <p className="panel-subtitle">
              Todavía no hay mensajes en esta sala. ¡Escribe el primero para saludar!
            </p>
          </div>
        ) : (
          <div className="room-chat-messages">
            {messages.map((msg) => {
              const isMine = msg.user_id === currentUserId;
              return (
                <div
                  key={msg.id}
                  className={`room-chat-bubble-row ${isMine ? 'is-mine' : 'is-theirs'}`}
                >
                  <div className={`room-chat-bubble ${isMine ? 'is-mine' : ''}`}>
                    <div className="room-chat-meta">
                      <strong>{getAuthorName(msg.user_id)}</strong>
                      <span>{formatMessageTime(msg.created_at)}</span>
                      {isMine && (
                        <button
                          type="button"
                          className="room-chat-del-btn"
                          onClick={() => handleDeleteMessage(msg.id)}
                          title="Borrar mensaje"
                          aria-label="Borrar mensaje"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <div className="room-chat-text">{msg.content}</div>
                  </div>
                </div>
              );
            })}
            <div ref={listEndRef} />
          </div>
        )}

        <form className="room-chat-form" onSubmit={handleSendMessage}>
          <input
            type="text"
            className="field-input"
            placeholder="Escribe un mensaje para la sala…"
            maxLength={1500}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={sending}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={sending || !draft.trim()}
          >
            {sending ? 'Enviando…' : 'Enviar'}
          </button>
        </form>
      </div>
    </section>
  );
}