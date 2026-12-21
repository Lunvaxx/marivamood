import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api.js';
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
  text: '¡Hola! Pregúntame lo que quieras: puedo elegir entre vuestras pendientes, recomendar pelis, series o planes nuevos, o adivinar un título que no recuerdes.',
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

function titleKey(category, title) {
  return `${category}:${String(title || '').trim().toLowerCase()}`;
}

function detectAiTask(question, hasPendingItems) {
  const q = question.toLowerCase();

  if (
    q.includes('no me acuerdo') ||
    q.includes('no recuerdo') ||
    q.includes('cómo se llama') ||
    q.includes('como se llama') ||
    q.includes('peli donde') ||
    q.includes('serie donde') ||
    q.includes('va de un') ||
    q.includes('trata de un')
  ) {
    return 'guess_title';
  }

  if (
    hasPendingItems &&
    (q.includes('qué vemos hoy') ||
      q.includes('que vemos hoy') ||
      q.includes('nuestra lista') ||
      q.includes('pendiente') ||
      q.includes('de la sala') ||
      q.includes('qué tenemos') ||
      q.includes('que tenemos'))
  ) {
    return 'mood_search';
  }

  return 'draft_list';
}

function formatApiError(code, retryAfter) {
  switch (code) {
    case 'NOT_AUTHENTICATED':
      return 'Tu sesión ha caducado. Recarga la página para volver a conectar con el Slime.';
    case 'NOT_ROOM_MEMBER':
      return 'Selecciona primero una sala en Salas y Listas para que pueda ayudarte.';
    case 'RATE_LIMITED':
      return retryAfter
        ? `Voy un poco rápido, dame ${retryAfter} segundos y vuelve a preguntarme.`
        : 'Has hecho muchas preguntas seguidas. Espera unos segundos e inténtalo de nuevo.';
    case 'AI_RATE_LIMITED':
      return 'El servicio de IA está saturado ahora mismo. Prueba de nuevo en un minuto.';
    case 'AI_NOT_CONFIGURED':
      return 'Falta configurar la clave de IA en Vercel para activar las respuestas.';
    case 'INPUT_TOO_SHORT':
      return 'Cuéntame un poquito más para poder darte buenas ideas.';
    default:
      return `No pude conectar ahora mismo (${code || 'error de red'}). Inténtalo de nuevo en un momento.`;
  }
}

export default function AiSlimeDock({
  activeRoom,
  roomItems = [],
  activePalette,
  onItemAdded,
  onCatalogUpdated,
  onMoodChange,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [loading, setLoading] = useState(false);
  const [addedTitles, setAddedTitles] = useState({});
  const [addingTitle, setAddingTitle] = useState('');
  const [catalogTitles, setCatalogTitles] = useState({});
  const [savingCatalogKey, setSavingCatalogKey] = useState('');
  const [catalogErrorKey, setCatalogErrorKey] = useState('');
  const [catalogErrorMsg, setCatalogErrorMsg] = useState('');

  const dockRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleOutsidePointerDown(event) {
      if (dockRef.current && !dockRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, messages, loading]);

  async function callAiTask(token, task, text) {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        task,
        room_id: activeRoom.id,
        text,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      const err = new Error(data?.error || `HTTP_${res.status}`);
      err.code = data?.error || `HTTP_${res.status}`;
      err.retryAfter = data?.retry_after_seconds;
      throw err;
    }

    return data;
  }

  async function checkExistingCatalogItems(suggestions) {
    const screenItems = suggestions.filter(
      (s) => s && (s.category === 'movie' || s.category === 'series')
    );
    if (screenItems.length === 0) return;

    try {
      const res = await apiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'check_catalog',
          items: screenItems.map((s) => ({
            title: s.title,
            category: s.category,
          })),
        },
      });
      if (Array.isArray(res?.existing) && res.existing.length > 0) {
        setCatalogTitles((prev) => {
          const next = { ...prev };
          res.existing.forEach((item) => {
            next[titleKey(item.category, item.title)] = true;
          });
          return next;
        });
      }
    } catch {
      // Silencioso
    }
  }

  async function handleAddToGlobalCatalog(suggestion) {
    if (
      !suggestion ||
      (suggestion.category !== 'movie' && suggestion.category !== 'series')
    ) {
      return;
    }
    const key = titleKey(suggestion.category, suggestion.title);
    if (savingCatalogKey || catalogTitles[key]) return;

    setSavingCatalogKey(key);
    setCatalogErrorKey('');
    setCatalogErrorMsg('');
    try {
      const res = await apiFetch('/api/resolve', {
        method: 'POST',
        body: {
          action: 'ensure_catalog',
          items: [
            {
              title: suggestion.title,
              category: suggestion.category,
              year: suggestion.year || null,
              synopsis: suggestion.synopsis || null,
            },
          ],
        },
      });

      setCatalogTitles((prev) => ({ ...prev, [key]: true }));
      if (onCatalogUpdated) {
        onCatalogUpdated(res?.added || []);
      }
      if (onMoodChange) onMoodChange('excited');
    } catch (err) {
      setCatalogErrorKey(key);
      setCatalogErrorMsg(err?.message || 'Error al guardar en catálogo');
    } finally {
      setSavingCatalogKey('');
    }
  }

  async function sendQuestion(rawQuestion) {
    const question = String(rawQuestion || '').trim();
    if (!question || loading) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question,
      suggestions: [],
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');

    if (!activeRoom?.id) {
      setMessages((prev) => [
        ...prev,
        {
          id: `noroom_${Date.now()}`,
          role: 'assistant',
          text: 'Primero crea o selecciona una sala en «Salas y Listas» para que pueda revisar vuestra lista y sugeriros ideas.',
          suggestions: [],
        },
      ]);
      return;
    }

    setLoading(true);
    if (onMoodChange) onMoodChange('thinking');

    try {
      let token = '';
      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        token = sessionData?.session?.access_token || '';
      }

      if (!token) {
        throw Object.assign(new Error('NOT_AUTHENTICATED'), { code: 'NOT_AUTHENTICATED' });
      }

      const pendingItems = roomItems.filter(
        (item) => item.status === 'pending' || item.status === 'in_progress'
      );
      let chosenTask = detectAiTask(question, pendingItems.length > 0);
      let response = await callAiTask(token, chosenTask, question);
      let result = response?.result || {};

      if (
        chosenTask === 'mood_search' &&
        result.valido !== false &&
        (!Array.isArray(result.matches) || result.matches.length === 0)
      ) {
        chosenTask = 'draft_list';
        response = await callAiTask(token, chosenTask, question);
        result = response?.result || {};
      }

      if (result.valido === false) {
        setMessages((prev) => [
          ...prev,
          {
            id: `inv_${Date.now()}`,
            role: 'assistant',
            text: result.motivo || 'Solo puedo ayudarte con películas, series, planes y ocio.',
            suggestions: [],
          },
        ]);
        if (onMoodChange) onMoodChange('calm');
        return;
      }

      let replyText = '';
      let suggestions = [];

      if (chosenTask === 'mood_search') {
        const matches = Array.isArray(result.matches) ? result.matches : [];
        replyText = result.mood_label
          ? `De vuestras pendientes, esto encaja con «${result.mood_label}»:`
          : 'De vuestra lista pendiente, os recomiendo empezar por aquí:';

        suggestions = matches
          .map((m) => {
            const existing = roomItems.find((ri) => ri.id === m.item_id);
            const title = m.title || existing?.title || '';
            if (!title) return null;
            return {
              title,
              category: normalizeCategory(m.category || existing?.category),
              year: m.year ?? existing?.year ?? null,
              duration_minutes: existing?.duration_minutes ?? null,
              synopsis: m.reason || existing?.synopsis || '',
              inRoomAlready: true,
            };
          })
          .filter(Boolean);
      } else if (chosenTask === 'guess_title') {
        const guesses = Array.isArray(result.guesses) ? result.guesses : [];
        replyText =
          guesses.length > 0
            ? 'Por lo que recuerdas, creo que puede ser alguno de estos títulos:'
            : 'No encontré ningún título claro con esas pistas.';

        suggestions = guesses
          .filter((g) => g && g.title)
          .map((g) => ({
            title: String(g.title).trim(),
            category: normalizeCategory(g.category),
            year: g.year ? Number(g.year) : null,
            duration_minutes: null,
            synopsis: g.reason || '',
            inRoomAlready: false,
          }));
      } else {
        const list = Array.isArray(result.items) ? result.items : [];
        replyText = result.list_title
          ? `${result.list_title}:`
          : 'Aquí tienes unas cuantas ideas para vuestra sala:';

        suggestions = list
          .filter((item) => item && item.title)
          .map((item) => ({
            title: String(item.title).trim(),
            category: normalizeCategory(item.category),
            year: item.year ? Number(item.year) : null,
            duration_minutes: null,
            synopsis: item.note || '',
            inRoomAlready: false,
          }));
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: replyText,
          suggestions,
        },
      ]);

      checkExistingCatalogItems(suggestions);

      if (onMoodChange) onMoodChange('excited');
    } catch (err) {
      const code = err?.code || err?.message || '';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: code.includes('404')
            ? 'El Slime Maestro responde en producción (Vercel). Si estás en local, pruébalo tras subir los cambios.'
            : formatApiError(code, err?.retryAfter),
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
      // Si falla la inserción no interrumpimos la conversación
    } finally {
      setAddingTitle('');
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    sendQuestion(inputText);
  }

  return (
    <div className="ai-slime-dock" ref={dockRef}>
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
                      const alreadyInRoom = Boolean(
                        sug.inRoomAlready ||
                          addedTitles[sug.title] ||
                          roomItems.some(
                            (ri) => ri.title?.toLowerCase() === sug.title.toLowerCase()
                          )
                      );
                      const isScreen =
                        sug.category === 'movie' || sug.category === 'series';
                      const catKey = titleKey(sug.category, sug.title);
                      const inGlobalCatalog = Boolean(catalogTitles[catKey]);
                      const isSavingCat = savingCatalogKey === catKey;
                      const failedCat = catalogErrorKey === catKey;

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
                            {failedCat && catalogErrorMsg && (
                              <span
                                className="ai-dock-suggestion-desc"
                                style={{ color: '#fda4af' }}
                              >
                                {catalogErrorMsg}
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                              flexShrink: 0,
                            }}
                          >
                            {isScreen && (
                              <button
                                type="button"
                                className={inGlobalCatalog ? 'btn-secondary' : 'btn-primary'}
                                disabled={inGlobalCatalog || isSavingCat}
                                onClick={() => handleAddToGlobalCatalog(sug)}
                                title="Guardar en el catálogo público para todos los usuarios"
                              >
                                {inGlobalCatalog
                                  ? 'En catálogo'
                                  : isSavingCat
                                    ? 'Guardando…'
                                    : failedCat
                                      ? 'Reintentar'
                                      : '+ Al catálogo'}
                              </button>
                            )}

                            {activeRoom && (
                              <button
                                type="button"
                                className={alreadyInRoom ? 'btn-secondary' : 'mini-btn'}
                                disabled={alreadyInRoom || addingTitle === sug.title}
                                onClick={() => handleAddSuggestion(sug)}
                                title="Añadir a la lista de tu sala activa"
                              >
                                {alreadyInRoom
                                  ? 'En sala'
                                  : addingTitle === sug.title
                                    ? 'Añadiendo…'
                                    : '+ A la sala'}
                              </button>
                            )}
                          </div>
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