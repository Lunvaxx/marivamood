import { ALL_CATEGORIES, FREE_CATEGORIES, sanitizeText } from './supabase.js';

export const MAX_INPUT_LENGTH = 240;

export const ALLOWED_TASKS = new Set([
  'clean_item',
  'guess_title',
  'find_duplicates',
  'mood_search',
  'draft_list',
  'tie_breaker',
  'pack_generator',
]);

export const PRO_TASKS = new Set(['tie_breaker', 'pack_generator']);

const TOTAL_DEADLINE_MS = 9500;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanEnvToken(value) {
  return String(value || '')
    .trim()
    .replace(/^["'`“”]+|["'`“”]+$/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .trim();
}

function normalizeProviderUrl(rawUrl) {
  let url = cleanEnvToken(rawUrl);
  if (!url) return '';

  if (url.includes('api.groq.com') && /\/openai\/v1\/?$/i.test(url)) {
    url = `${url.replace(/\/+$/, '')}/chat/completions`;
  } else if (
    url.includes('generativelanguage.googleapis.com') &&
    /\/v1beta(?:\/openai)?\/?$/i.test(url)
  ) {
    url = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  }

  return url;
}

function parseRetryAfterMs(headerValue) {
  if (!headerValue) return 1000;
  const seconds = Number(headerValue);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 1500);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(dateMs - Date.now(), 400), 1500);
  }
  return 1000;
}

export function normalizeForMatch(value) {
  if (typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getProviderConfig(prefix) {
  const url = normalizeProviderUrl(process.env[`${prefix}_API_URL`]);
  const apiKey = cleanEnvToken(process.env[`${prefix}_API_KEY`]);
  const model = cleanEnvToken(process.env[`${prefix}_MODEL`]);

  if (!url || !apiKey || !model) return null;
  if (!url.startsWith('https://')) return null;

  return { name: prefix, url, apiKey, model };
}

function getFallbackModelsForProvider(provider) {
  const candidates = [provider.model];

  if (provider.url.includes('api.groq.com')) {
    candidates.push(
      'openai/gpt-oss-120b',
      'llama-3.1-8b-instant',
      'openai/gpt-oss-20b',
      'meta-llama/llama-4-scout-17b-16e-instruct'
    );
  } else if (provider.url.includes('generativelanguage.googleapis.com')) {
    candidates.push(
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3-flash-preview',
      'gemini-2.0-flash'
    );
  }

  return [...new Set(candidates.filter(Boolean))];
}

export function getConfiguredProviders() {
  return [getProviderConfig('AI'), getProviderConfig('AI_FALLBACK')].filter(Boolean);
}

export function hasAiProvider() {
  return getConfiguredProviders().length > 0;
}

function extractMessageText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('\n');
  }
  return '';
}

function extractProviderErrorReason(bodyText) {
  if (!bodyText) return '';
  try {
    const parsed = JSON.parse(bodyText);
    const errObj = Array.isArray(parsed) ? parsed[0]?.error : parsed?.error;
    const msg = errObj?.message || parsed?.message;
    if (typeof msg === 'string' && msg.trim()) {
      return sanitizeText(msg, 120);
    }
  } catch {
    const plain = sanitizeText(bodyText.replace(/<[^>]+>/g, ' '), 110);
    if (plain) return plain;
  }
  return '';
}

function extractJsonObject(rawText, providerName) {
  if (!rawText || typeof rawText !== 'string') {
    const err = new Error('AI_EMPTY_RESPONSE');
    err.provider = providerName;
    throw err;
  }

  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Recortamos del primer { al último } si hubo texto alrededor
  }

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const slice = cleaned.slice(firstBrace, lastBrace + 1);
      const parsed = JSON.parse(slice);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Caemos al error controlado de abajo
    }
  }

  const err = new Error('AI_INVALID_JSON');
  err.provider = providerName;
  throw err;
}

async function sendCompletionRequest({
  provider,
  modelName,
  systemPrompt,
  userData,
  temperature,
  maxTokens,
  useJsonMode,
  timeoutMs,
}) {
  const payload = {
    model: modelName,
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `<DATOS_USUARIO>\n${JSON.stringify(userData)}\n</DATOS_USUARIO>`,
      },
    ],
  };

  if (useJsonMode) {
    payload.response_format = { type: 'json_object' };
  }

  if (provider.url.includes('groq.com') && modelName.includes('gpt-oss')) {
    payload.reasoning_effort = 'low';
  }

  let response;
  try {
    response = await fetch(provider.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(Math.max(1500, timeoutMs)),
    });
  } catch (fetchErr) {
    const err = new Error(fetchErr?.name === 'TimeoutError' ? 'AI_TIMEOUT' : 'AI_NETWORK_ERROR');
    err.provider = provider.name;
    throw err;
  }

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const err = new Error(`AI_HTTP_${response.status}`);
    err.status = response.status;
    err.provider = provider.name;
    err.body = bodyText.slice(0, 300);
    err.retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
    throw err;
  }

  const data = await response.json();
  const text = extractMessageText(data);
  return extractJsonObject(text, provider.name);
}

export async function callAiJson({
  systemPrompt,
  userData,
  temperature = 0.25,
  maxTokens = 2048,
}) {
  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    const err = new Error('AI_NOT_CONFIGURED');
    err.status = 503;
    throw err;
  }

  const deadline = Date.now() + TOTAL_DEADLINE_MS;
  const attemptsLog = [];
  let lastError = null;

  for (const provider of providers) {
    const modelsToTry = getFallbackModelsForProvider(provider);

    for (const modelName of modelsToTry) {
      if (deadline - Date.now() < 1500) break;
      let useJsonMode = true;
      let switchModel = false;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const remainingMs = deadline - Date.now();
        if (remainingMs < 1500) break;

        try {
          const result = await sendCompletionRequest({
            provider,
            modelName,
            systemPrompt,
            userData,
            temperature,
            maxTokens,
            useJsonMode,
            timeoutMs: remainingMs,
          });
          return { data: result, provider: provider.name };
        } catch (err) {
          lastError = err;
          const reason = extractProviderErrorReason(err.body);
          attemptsLog.push(
            reason
              ? `${provider.name}(${modelName}):${err.message} [${reason}]`
              : `${provider.name}(${modelName}):${err.message}`
          );

          if (err.status === 400 && useJsonMode) {
            useJsonMode = false;
            continue;
          }

          if (err.status === 404) {
            switchModel = true;
            break;
          }

          if (err.status === 429 || err.status === 503) {
            const waitMs = Math.min(err.retryAfterMs || 900, 1500);
            if (attempt === 0 && deadline - Date.now() > waitMs + 2000) {
              await sleep(waitMs);
              continue;
            }
            break;
          }

          break;
        }
      }

      if (!switchModel) break;
    }
  }

  const finalError = lastError || new Error('AI_UNAVAILABLE');
  if (attemptsLog.length > 0) {
    finalError.attemptsSummary = [...new Set(attemptsLog)].join(' | ');
  }
  throw finalError;
}

function parseSafeYear(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1800 || num > 2100) return null;
  return num;
}

function cleanStringList(value, maxItems, maxLen) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];

  for (const entry of value) {
    const clean = sanitizeText(String(entry || ''), maxLen);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }

  return out;
}

export function buildCategoryGuide(isPro) {
  const base = 'movie (películas), series (series de TV o anime), plan (planes, citas o actividades)';
  if (!isPro) return base;
  return (
    `${base}, videogame (videojuegos), boardgame (juegos de mesa o cartas), ` +
    `travel (viajes o escapadas), food (comida o restaurantes), ` +
    `book (libros, cómics, manga o podcasts), music (música, álbumes o eventos), ` +
    `challenge (retos o dinámicas), wishlist (lista de deseos o compras compartidas)`
  );
}

export function validateTaskResult(task, raw, context = {}) {
  const allowedCategories = context.isPro ? ALL_CATEGORIES : FREE_CATEGORIES;
  const fallbackCategory =
    context.preferredCategory && allowedCategories.has(context.preferredCategory)
      ? context.preferredCategory
      : task === 'pack_generator'
        ? 'challenge'
        : task === 'guess_title'
          ? 'movie'
          : 'plan';

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valido: false,
      motivo: 'No pude entender la respuesta. Inténtalo de nuevo en unos segundos.',
    };
  }

  if (raw.valido !== true) {
    return {
      valido: false,
      motivo: sanitizeText(
        raw.motivo || 'Solo puedo ayudarte con películas, series, planes y ocio en grupo.',
        180
      ),
    };
  }

  if (task === 'clean_item') {
    const title = sanitizeText(raw.title || '', 160);
    if (!title) {
      return { valido: false, motivo: 'No encontré un título claro en ese texto.' };
    }
    const cat = String(raw.category || '').trim();
    return {
      valido: true,
      category: allowedCategories.has(cat) ? cat : fallbackCategory,
      title,
      year: parseSafeYear(raw.year),
      genres: cleanStringList(raw.genres, 5, 40),
      tags: cleanStringList(raw.tags, 6, 30),
      synopsis_hint: sanitizeText(raw.synopsis_hint || '', 260) || null,
    };
  }

  if (task === 'guess_title') {
    const rawGuesses = Array.isArray(raw.guesses) ? raw.guesses : [];
    const guesses = [];
    const seen = new Set();

    for (const entry of rawGuesses) {
      const title = sanitizeText(entry?.title || '', 160);
      const key = normalizeForMatch(title);
      if (!title || seen.has(key)) continue;
      seen.add(key);

      const cat = String(entry?.category || '').trim();
      const conf = ['high', 'medium', 'low'].includes(entry?.confidence)
        ? entry.confidence
        : 'medium';

      guesses.push({
        title,
        category: allowedCategories.has(cat) ? cat : fallbackCategory,
        year: parseSafeYear(entry?.year),
        confidence: conf,
        reason:
          sanitizeText(entry?.reason || 'Encaja con las pistas que has dado.', 180) || null,
      });

      if (guesses.length >= 4) break;
    }

    if (guesses.length === 0) {
      return {
        valido: false,
        motivo: 'No pude identificar ninguna obra clara con esas pistas. Prueba añadiendo algún detalle más.',
      };
    }

    return { valido: true, guesses };
  }

  if (task === 'find_duplicates') {
    const candidateMap = context.candidateMap || new Map();
    const list = Array.isArray(raw.duplicates) ? raw.duplicates : [];
    const seen = new Set();
    const duplicates = [];

    for (const item of list) {
      const id = String(item?.item_id || '').trim();
      if (!candidateMap.has(id) || seen.has(id)) continue;
      seen.add(id);
      const ref = candidateMap.get(id);
      const conf = ['exact', 'high', 'medium'].includes(item?.confidence)
        ? item.confidence
        : 'medium';

      duplicates.push({
        item_id: id,
        title: ref.title,
        year: ref.year ?? null,
        category: ref.category,
        confidence: conf,
        reason: sanitizeText(item?.reason || 'Posible título repetido en tu sala.', 120),
      });

      if (duplicates.length >= 5) break;
    }

    return { valido: true, duplicates };
  }

  if (task === 'mood_search') {
    const candidateMap = context.candidateMap || new Map();
    const list = Array.isArray(raw.matches) ? raw.matches : [];
    const seen = new Set();
    const matches = [];

    for (const item of list) {
      const id = String(item?.item_id || '').trim();
      if (!candidateMap.has(id) || seen.has(id)) continue;
      seen.add(id);
      const ref = candidateMap.get(id);

      matches.push({
        item_id: id,
        title: ref.title,
        category: ref.category,
        year: ref.year ?? null,
        reason: sanitizeText(item?.reason || 'Encaja bien con lo que te apetece hoy.', 140),
      });

      if (matches.length >= 5) break;
    }

    return {
      valido: true,
      mood_label: sanitizeText(raw.mood_label || '', 60) || null,
      matches,
    };
  }

  if (task === 'draft_list') {
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const items = [];
    const seenTitles = new Set();

    for (const entry of rawItems) {
      const title = sanitizeText(entry?.title || '', 140);
      const key = normalizeForMatch(title);
      if (!title || seenTitles.has(key)) continue;
      seenTitles.add(key);

      const cat = String(entry?.category || '').trim();
      items.push({
        title,
        category: allowedCategories.has(cat) ? cat : fallbackCategory,
        year: parseSafeYear(entry?.year),
        note: sanitizeText(entry?.note || '', 160) || null,
      });

      if (items.length >= 8) break;
    }

    if (items.length === 0) {
      return {
        valido: false,
        motivo: 'No pude sacar ideas válidas para esa lista. Prueba describiendo un plan o género.',
      };
    }

    return {
      valido: true,
      list_title: sanitizeText(raw.list_title || '', 80) || 'Lista sugerida',
      items,
    };
  }

  if (task === 'tie_breaker') {
    const candidateMap = context.candidateMap || new Map();
    const winnerId = String(raw.winner_id || '').trim();
    if (!candidateMap.has(winnerId)) {
      return {
        valido: false,
        motivo: 'No pude decidir entre esas opciones. Prueba a pulsar otra vez.',
      };
    }

    const runnerUpRaw = String(raw.runner_up_id || '').trim();
    const runnerUpId =
      runnerUpRaw && runnerUpRaw !== winnerId && candidateMap.has(runnerUpRaw)
        ? runnerUpRaw
        : null;

    const winner = candidateMap.get(winnerId);
    const runnerUp = runnerUpId ? candidateMap.get(runnerUpId) : null;

    return {
      valido: true,
      winner_id: winnerId,
      winner_title: winner.title,
      runner_up_id: runnerUpId,
      runner_up_title: runnerUp ? runnerUp.title : null,
      verdict:
        sanitizeText(raw.verdict || '', 260) ||
        'Esta opción es la que mejor encaja ahora mismo con el grupo.',
    };
  }

  if (task === 'pack_generator') {
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const items = [];
    const seenTitles = new Set();

    for (const entry of rawItems) {
      const title = sanitizeText(entry?.title || '', 140);
      const key = normalizeForMatch(title);
      if (!title || seenTitles.has(key)) continue;
      seenTitles.add(key);

      const cat = String(entry?.category || '').trim();
      items.push({
        title,
        category: ALL_CATEGORIES.has(cat) ? cat : fallbackCategory,
        note: sanitizeText(entry?.note || '', 200) || null,
        tags: cleanStringList(entry?.tags, 4, 30),
      });

      if (items.length >= 10) break;
    }

    if (items.length === 0) {
      return {
        valido: false,
        motivo: 'No pude generar el pack con esa descripción. Prueba con un tema de ocio o retos.',
      };
    }

    return {
      valido: true,
      pack_title: sanitizeText(raw.pack_title || '', 80) || 'Pack del grupo',
      items,
    };
  }

  return { valido: false, motivo: 'Tarea no válida.' };
}