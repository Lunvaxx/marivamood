import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { SlimeFigure } from './SlimeMascot.jsx';

const QUICK_PROMPTS = [
  '¿Qué vemos hoy?',
  'Una peli corta (< 2 h)',
  'Plan tranquilo en pareja',
  'Recomiéndame según nuestra lista',
];

const INITIAL_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  text: '¡Hola! Pregúntame lo que quieras: puedo recomendarte pelis, series o planes según vuestra sala y añadirlos con un clic.',
  suggestions: [],
};

function normalizeCategory(raw) {
  const val = String(raw || '').toLowerCase();
  if (val.includes('movie') || val.includes('peli')) return 'movie';
  if (val.includes('series') || val.includes('serie')) return 'series';
  return 'plan';
}

function getCategoryLabel(cat) {
  if (cat === 'movie') return 'Película';
  if (cat === 'series') return 'Serie';
  return 'Plan';
}

export default function AiSlimeDock({
  activeRoom,
  roomItems = [],
  activePalette,
  onItemAdded,
  onMoodChange,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [loading, setLoading] = useState(false);
  const [addedTitles, setAddedTitles] = useState({});
  const [addingTitle, setAddingTitle] = useState('');

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, messages, loading]);

  async function sendQuestion(rawQuestion) {
    const question = String(rawQuestion || '').trim();
    if (!question || loading) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question,
      suggestions: [],
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setLoading(true);
    if (onMoodChange) onMoodChange('thinking');

    try {
      let token = '';
      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        token = sessionData?.session?.access_token || '';
      }

      const compactItems = roomItems.slice(0, 40).map((item) => ({
        title: item.title,
        category: item.category,
        status: item.status,
        year: item.year,
        duration_minutes: item.duration_minutes,
      }));

      const headers = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch('/api/ai', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: question,
          message: question,
          query: question,
          roomId: activeRoom?.id || '',
          room_id: activeRoom?.id || '',
          roomName: activeRoom?.name || '',
          roomItems: compactItems,
          history: nextHistory.slice(-8).map((m) => ({
            role: m.role,
            content: m.text,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || data?.message || `Error HTTP ${res.status}`);
      }

      const replyText =
        data?.reply ||
        data?.answer ||
        data?.text ||
        data?.message ||
        data?.response ||
        data?.output ||
        (typeof data === 'string' ? data : 'Aquí tienes algunas ideas para vuestra sala:');

      const rawSuggestions = Array.isArray(data?.suggestions)
        ? data.suggestions
        : Array.isArray(data?.recommendations)
          ? data.recommendations
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data?.results)
              ? data.results
              : [];

      const cleanSuggestions = rawSuggestions
        .filter((s) => s && (s.title || s.name))
        .map((s) => ({
          title: String(s.title || s.name).trim(),
          category: normalizeCategory(s.category || s.type),
          year: s.year ? Number(s.year) : null,
          duration_minutes: s.duration_minutes ? Number(s.duration_minutes) : null,
          synopsis: s.synopsis || s.reason || s.description || '',
          primary_link: s.primary_link || s.link || s.url || '',
        }));

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: replyText,
          suggestions: cleanSuggestions,
        },
      ]);

      if (onMoodChange) onMoodChange('excited');
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text:
            err?.message?.includes('404')
              ? 'El asistente IA responde en producción (Vercel). Si estás en local, pruébalo tras subir los cambios.'
              : `No pude conectar ahora mismo (${err?.message || 'error de red'}). Inténtalo de nuevo en un momento.`,
          suggestions: [],
        },
      ]);
      if (onMoodChange) onMoodChange('calm');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddSuggestion(suggestion) {
    if (!supabase || !activeRoom?.id || addingTitle) return;

    setAddingTitle(suggestion.title);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const currentUserId = userData?.user?.id || null;

      const payload = {
        room_id: activeRoom.id,
        category: suggestion.category,
        title: suggestion.title,
        year: suggestion.year || null,
        duration_minutes: suggestion.duration_minutes || null,
        synopsis: suggestion.synopsis || null,
        primary_link: suggestion.primary_link || null,
        status: 'pending',
        added_by: currentUserId,
      };

      const { data, error } = await supabase
        .from('room_items')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;

      setAddedTitles((prev) => ({ ...prev, [suggestion.title]: true }));
      if (onItemAdded && data) onItemAdded(data);
      if (onMoodChange) onMoodChange('excited');
    } catch {
      // Si falla la inserción no rompemos el flujo del chat
    } finally {
      setAddingTitle('');
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    sendQuestion(inputText);
  }

  return (
    <div className="ai-slime-dock">
      {isOpen && (
        <section
          className="liquid-card ai-dock-window"
          aria-label="Asistente IA Slime Maestro"
        >
          <div className="ai-dock-header">
            <div className="ai-dock-header-title">
              <span className="brand-dot" />
              <div>
                <h3 className="ai-dock-title">Slime Maestro</h3>
                <span className="ai-dock-subtitle">
                  {activeRoom ? `Sala: ${activeRoom.name}` : 'Sin sala seleccionada'}
                </span>
              </div>
            </div>

            <div className="ai-dock-header-actions">
              {messages.length > 1 && (
                <button
                  type="button"
                  className="icon-pill-btn"
                  onClick={() => setMessages([INITIAL_MESSAGE])}
                  title="Reiniciar conversación"
                >
                  Limpiar
                </button>
              )}
              <button
                type="button"
                className="icon-pill-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Minimizar asistente"
              >
                —
              </button>
            </div>
          </div>

          <div className="ai-dock-messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`ai-dock-msg ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`}
              >
                <p className="ai-dock-msg-text">{msg.text}</p>

                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="ai-dock-suggestions">
                    {msg.suggestions.map((sug, idx) => {
                      const alreadyAdded = Boolean(
                        addedTitles[sug.title] ||
                          roomItems.some(
                            (ri) => ri.title?.toLowerCase() === sug.title.toLowerCase()
                          )
                      );
                      return (
                        <div key={`${sug.title}_${idx}`} className="ai-dock-suggestion-card">
                          <div className="ai-dock-suggestion-info">
                            <span className="ai-dock-suggestion-meta">
                              {getCategoryLabel(sug.category)}
                              {sug.year ? ` · ${sug.year}` : ''}
                              {sug.duration_minutes ? ` · ${sug.duration_minutes} min` : ''}
                            </span>
                            <strong className="ai-dock-suggestion-title">{sug.title}</strong>
                            {sug.synopsis && (
                              <span className="ai-dock-suggestion-desc">{sug.synopsis}</span>
                            )}
                          </div>

                          {activeRoom && (
                            <button
                              type="button"
                              className={alreadyAdded ? 'btn-secondary' : 'btn-primary'}
                              disabled={alreadyAdded || addingTitle === sug.title}
                              onClick={() => handleAddSuggestion(sug)}
                            >
                              {alreadyAdded
                                ? 'En lista'
                                : addingTitle === sug.title
                                  ? 'Añadiendo…'
                                  : '+ Añadir'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="ai-dock-msg is-assistant">
                <p className="ai-dock-msg-text">Pensando ideas con el Slime…</p>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="ai-dock-chips">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className="chip chip-btn"
                disabled={loading}
                onClick={() => sendQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <form className="ai-dock-form" onSubmit={handleFormSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="text-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Pregúntale al Slime Maestro…"
              disabled={loading}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={loading || !inputText.trim()}
            >
              Enviar
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`ai-slime-trigger ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Cerrar Slime Maestro' : 'Abrir Slime Maestro'}
        title={isOpen ? 'Cerrar ventanita' : '¿Dudas? Pregúntale al Slime Maestro'}
      >
        {!isOpen && <span className="ai-slime-tag">¿Preguntas?</span>}
        <SlimeFigure
          palette={activePalette}
          mood={loading ? 'thinking' : isOpen ? 'excited' : 'thinking'}
          size={82}
          questionTail={true}
        />
      </button>
    </div>
  );
}