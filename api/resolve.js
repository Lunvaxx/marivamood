import { getSupabaseAdmin, isSafeHttpUrl, requireUser } from './_lib/supabase.js';
import { fetchPosterFallback, searchWikidata } from './_lib/wikimedia.js';
import { findStreamingWatchLinks } from './_lib/streaming.js';
import { findTrailerMedia } from './_lib/trailer.js';

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const WIKIPEDIA_ES_API = 'https://es.wikipedia.org/w/api.php';
const WIKIPEDIA_EN_API = 'https://en.wikipedia.org/w/api.php';
const TVMAZE_SINGLE_SEARCH = 'https://api.tvmaze.com/singlesearch/shows';
const COMMONS_FILE_PATH = 'https://commons.wikimedia.org/wiki/Special:FilePath/';
const USER_AGENT = 'MarivaMood/1.0 (https://marivamood.vercel.app; contact@marivamood.vercel.app)';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const MOVIE_QIDS = new Set([
  'Q11424', 'Q24862', 'Q93204', 'Q202866', 'Q130232', 'Q29168811', 'Q229390', 'Q506240',
]);

const SERIES_QIDS = new Set([
  'Q5398426', 'Q15416', 'Q1259759', 'Q581714', 'Q63952888', 'Q217178', 'Q526877',
]);

const ALLOWED_STREAMING_PLATFORMS = new Map([
  ['netflix', 'Netflix'],
  ['prime video', 'Prime Video'],
  ['amazon prime video', 'Prime Video'],
  ['amazon video', 'Prime Video'],
  ['disney+', 'Disney+'],
  ['disney plus', 'Disney+'],
  ['max', 'Max'],
  ['hbo max', 'Max'],
  ['hbo', 'Max'],
  ['movistar+', 'Movistar+'],
  ['movistar plus+', 'Movistar+'],
  ['movistar plus', 'Movistar+'],
  ['apple tv+', 'Apple TV+'],
  ['apple tv plus', 'Apple TV+'],
  ['apple tv', 'Apple TV+'],
  ['skyshowtime', 'SkyShowtime'],
  ['filmin', 'Filmin'],
  ['crunchyroll', 'Crunchyroll'],
  ['rakuten tv', 'Rakuten TV'],
  ['atresplayer', 'Atresplayer'],
  ['rtve play', 'RTVE Play'],
  ['pluto tv', 'Pluto TV'],
  ['mitele', 'Mitele'],
  ['youtube', 'YouTube'],
]);

const TRAILER_STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'y', 'o',
  'en', 'a', 'al', 'por', 'para', 'con', 'sin', 'sobre', 'the', 'of', 'and',
  'in', 'on', 'at', 'to', 'for', 'with', 'a', 'an', 'pelicula', 'movie', 'film',
  'serie', 'series', 'temporada', 'season', 'oficial', 'official', 'trailer',
  'teaser', 'avance', 'hd', '4k', '1080p', 'castellano', 'espanol', 'español',
  'subtitulado', 'latino', 'vose', 'espana', 'españa', 'spain',
]);

const NEGATIVE_TRAILER_PHRASES = [
  'fan made', 'fanmade', 'concept trailer', 'trailer concept', 'parody', 'parodia',
  'reaction', 'reaccion', 'review', 'resena', 'reseña', 'resumen', 'explicacion',
  'ending explained', 'final explicado', 'escena', 'scene', 'clip', 'ost',
  'soundtrack', 'banda sonora', 'cancion', 'song', 'gameplay', 'walkthrough',
  'behind the scenes', 'detras de camaras', 'making of', 'entrevista', 'interview',
  'honest trailer', 'pitch meeting', 'tiktok', 'shorts',
];

const SEQUEL_GUARD_PHRASES = [
  'beyond the spider', 'mas alla del spider', 'no way home', 'far from home',
  'homecoming', 'into the spider', 'nuevo universo', 'brand new day',
  'part 2', 'parte 2', 'part ii', 'parte ii', 'part 3', 'parte 3',
  'capitulo 2', 'chapter 2', 'temporada 2', 'season 2', 'temporada 3', 'season 3',
  'temporada 4', 'season 4', 'temporada 5', 'season 5', 'remake', 'live action',
];

function sendJson(res, status, payload) {
  return res.status(status).json(payload);
}

function getErrorMessage(err, fallback = 'UNKNOWN_ERROR') {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err.message === 'string' && err.message) {
    return err.code ? `${err.code}: ${err.message}` : err.message;
  }
  return fallback;
}

function cleanText(value, maxLen = 2000) {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function normalizeSearchPhrase(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractDistinctiveTokens(value) {
  return normalizeSearchPhrase(value)
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !TRAILER_STOPWORDS.has(tok));
}

function extractSubtitleTokens(value) {
  const raw = String(value || '');
  const parts = raw.split(/[:\-–—]/);
  if (parts.length < 2) return [];
  return extractDistinctiveTokens(parts.slice(1).join(' '));
}

function parseDurationSeconds(simpleText) {
  if (!simpleText || typeof simpleText !== 'string') return null;
  const parts = simpleText.trim().split(':').map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function scoreTrailerCandidate({
  videoTitle,
  channelName = '',
  durationSec = null,
  title,
  originalTitle,
  year,
  category,
}) {
  const normVideo = normalizeSearchPhrase(videoTitle);
  const normChannel = normalizeSearchPhrase(channelName);
  const normTargetEs = normalizeSearchPhrase(title);
  const normTargetEn = normalizeSearchPhrase(originalTitle || title);
  const combinedTargetNorm = `${normTargetEs} ${normTargetEn}`;

  if (!normVideo) return -1;

  for (const bad of NEGATIVE_TRAILER_PHRASES) {
    if (!combinedTargetNorm.includes(bad) && normVideo.includes(bad)) {
      return -1;
    }
  }

  for (const seq of SEQUEL_GUARD_PHRASES) {
    if (!combinedTargetNorm.includes(seq) && normVideo.includes(seq)) {
      return -1;
    }
  }

  const targetNums = new Set(combinedTargetNorm.match(/\b[2-9]\b/g) || []);
  const videoNums = normVideo.match(/\b[2-9]\b/g) || [];
  for (const num of videoNums) {
    if (!targetNums.has(num) && String(year || '') !== num) {
      return -1;
    }
  }

  const esTokens = extractDistinctiveTokens(title);
  const enTokens = extractDistinctiveTokens(originalTitle || title);
  const esSubTokens = extractSubtitleTokens(title);
  const enSubTokens = extractSubtitleTokens(originalTitle || title);

  const countMatches = (tokens) =>
    tokens.filter((t) => new RegExp(`\\b${t}\\b`).test(normVideo)).length;

  const esRatio = esTokens.length > 0 ? countMatches(esTokens) / esTokens.length : 0;
  const enRatio = enTokens.length > 0 ? countMatches(enTokens) / enTokens.length : 0;
  const bestRatio = Math.max(esRatio, enRatio);

  if (bestRatio < 0.75) {
    return -1;
  }

  if (esSubTokens.length > 0 || enSubTokens.length > 0) {
    const subMatched =
      countMatches(esSubTokens) > 0 || countMatches(enSubTokens) > 0;
    if (!subMatched) {
      return -1;
    }
  }

  let score = Math.round(bestRatio * 100);

  if (normVideo.includes('castellano')) score += 55;
  if (normVideo.includes('espanol') && !normVideo.includes('latino')) score += 30;
  if (normVideo.includes('latino')) score -= 35;
  if (normVideo.includes('subtitulado') || normVideo.includes('vose')) score -= 20;

  if (
    normChannel.includes('espana') ||
    normChannel.includes('spain') ||
    normChannel.includes('sensacine') ||
    normChannel.includes('trailers in spanish')
  ) {
    score += 40;
  }

  if (normVideo.includes('trailer')) score += 25;
  if (normVideo.includes('oficial') || normVideo.includes('official')) score += 15;
  if (year && normVideo.includes(String(year))) score += 12;
  if (
    category === 'series' &&
    (normVideo.includes('serie') ||
      normVideo.includes('temporada 1') ||
      normVideo.includes('season 1'))
  ) {
    score += 10;
  }

  if (normVideo.includes('teaser')) score -= 18;

  if (typeof durationSec === 'number') {
    if (durationSec < 25 || durationSec > 320) {
      score -= 60;
    } else if (durationSec >= 55 && durationSec <= 210) {
      score += 12;
    }
  }

  return score;
}

function extractYtInitialDataJson(html) {
  const marker = 'var ytInitialData =';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < html.length; i += 1) {
    const ch = html[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function collectYoutubeVideoRenderers(node, out = []) {
  if (!node || typeof node !== 'object' || out.length >= 25) return out;
  if (Array.isArray(node)) {
    for (const item of node) collectYoutubeVideoRenderers(item, out);
    return out;
  }
  if (node.videoRenderer && typeof node.videoRenderer === 'object') {
    const vr = node.videoRenderer;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : null;
    const videoTitle =
      vr.title?.runs?.map((r) => r.text).join('') ||
      vr.title?.simpleText ||
      '';
    const channelName =
      vr.ownerText?.runs?.map((r) => r.text).join('') ||
      vr.longBylineText?.runs?.map((r) => r.text).join('') ||
      '';
    const durationText = vr.lengthText?.simpleText || '';
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) && videoTitle) {
      out.push({
        videoId,
        videoTitle,
        channelName,
        durationSec: parseDurationSeconds(durationText),
      });
    }
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === 'object') {
      collectYoutubeVideoRenderers(val, out);
    }
  }
  return out;
}

async function searchYoutubeCandidates(query) {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=es&gl=ES`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept-Language': 'es-ES,es;q=0.9',
        Accept: 'text/html',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const initialData = extractYtInitialDataJson(html);
    if (!initialData) return [];
    return collectYoutubeVideoRenderers(initialData, []);
  } catch {
    return [];
  }
}

async function verifyYoutubeEmbeddable(videoId) {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const res = await fetch(oembedUrl, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: cleanText(data?.title, 300) || '',
      author: cleanText(data?.author_name, 150) || '',
    };
  } catch {
    return null;
  }
}

async function findSpanishMatchedTrailer({
  title,
  originalTitle,
  year,
  category,
  wikidataEntity = null,
}) {
  const queries = [
    `"${title}" trailer oficial castellano`,
    `${title}${year ? ` ${year}` : ''} trailer castellano`,
  ];
  if (originalTitle && normalizeSearchPhrase(originalTitle) !== normalizeSearchPhrase(title)) {
    queries.push(`"${originalTitle}" trailer castellano`);
  }

  const batches = await Promise.all(
    queries.map((q) => withTimeout(searchYoutubeCandidates(q), 3500, []))
  );

  const byId = new Map();
  for (const list of batches) {
    for (const item of list) {
      if (!byId.has(item.videoId)) {
        byId.set(item.videoId, item);
      }
    }
  }

  const ranked = Array.from(byId.values())
    .map((cand) => ({
      ...cand,
      score: scoreTrailerCandidate({
        videoTitle: cand.videoTitle,
        channelName: cand.channelName,
        durationSec: cand.durationSec,
        title,
        originalTitle,
        year,
        category,
      }),
    }))
    .filter((cand) => cand.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const candidate of ranked.slice(0, 4)) {
    const oembed = await withTimeout(verifyYoutubeEmbeddable(candidate.videoId), 2200, null);
    if (!oembed) continue;
    const verifiedScore = scoreTrailerCandidate({
      videoTitle: oembed.title || candidate.videoTitle,
      channelName: oembed.author || candidate.channelName,
      durationSec: candidate.durationSec,
      title,
      originalTitle,
      year,
      category,
    });
    if (verifiedScore > 0) {
      return {
        url: `https://www.youtube-nocookie.com/embed/${candidate.videoId}`,
        type: 'youtube',
        v: 2,
      };
    }
  }

  const fallback = await withTimeout(
    findTrailerMedia({ title, originalTitle, year, category, wikidataEntity }).catch(() => null),
    3000,
    null
  );

  if (fallback?.url) {
    const idMatch = String(fallback.url).match(
      /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    if (idMatch) {
      const oembed = await withTimeout(verifyYoutubeEmbeddable(idMatch[1]), 2200, null);
      if (
        oembed &&
        scoreTrailerCandidate({
          videoTitle: oembed.title,
          channelName: oembed.author,
          title,
          originalTitle,
          year,
          category,
        }) > 0
      ) {
        return {
          url: `https://www.youtube-nocookie.com/embed/${idMatch[1]}`,
          type: 'youtube',
          v: 2,
        };
      }
    } else if (fallback.type === 'video' && isSafeHttpUrl(fallback.url)) {
      return { url: fallback.url, type: 'video', v: 2 };
    }
  }

  return null;
}

function sanitizeAiFallbackSynopsis(rawText) {
  const cleaned = cleanText(rawText, 1500);
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (
    lower.includes('usuario menciona') ||
    lower.includes('que mencionas') ||
    lower.includes('has mencionado') ||
    lower.includes('te recomiendo') ||
    lower.includes('ideal para ti')
  ) {
    return null;
  }
  return cleaned;
}

function normalizeYear(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    const y = Math.round(value);
    return Number.isFinite(y) && y >= 1880 && y <= 2100 ? y : null;
  }
  if (typeof value !== 'string') return null;
  const match = value.match(/(\d{4})/);
  if (!match) return null;
  const year = Number(match[1]);
  if (!Number.isFinite(year) || year < 1880 || year > 2100) return null;
  return year;
}

function normalizePositiveInt(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

function sanitizeWatchLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];
  const seen = new Set();
  const result = [];
  for (const entry of rawLinks) {
    const rawPlatform = cleanText(entry?.platform, 60);
    const url = cleanText(entry?.url, 1200);
    if (!rawPlatform || !url || !isSafeHttpUrl(url)) continue;
    const normalized = ALLOWED_STREAMING_PLATFORMS.get(rawPlatform.toLowerCase());
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ platform: normalized, url });
    if (result.length >= 8) break;
  }
  return result;
}

function sanitizeTrailer(rawTrailer) {
  if (!rawTrailer || typeof rawTrailer !== 'object') return null;
  const url = cleanText(rawTrailer.url, 1200);
  if (!url || !isSafeHttpUrl(url)) return null;
  const type = rawTrailer.type === 'video' ? 'video' : 'youtube';
  const v = Number(rawTrailer.v) || 1;
  return { url, type, v };
}

function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

function commonsImageUrl(fileName, width = 800) {
  if (!fileName || typeof fileName !== 'string') return null;
  const normalized = fileName.trim().replace(/^File:/i, '').replace(/ /g, '_');
  if (!normalized) return null;
  return `${COMMONS_FILE_PATH}${encodeURIComponent(normalized)}?width=${width}`;
}

function extractClaims(entity, prop) {
  const claims = entity?.claims?.[prop];
  return Array.isArray(claims) ? claims : [];
}

function extractEntityIds(entity, prop) {
  return extractClaims(entity, prop)
    .map((c) => c?.mainsnak?.datavalue?.value?.id)
    .filter((id) => typeof id === 'string' && /^Q\d+$/.test(id));
}

function extractFirstTimeYear(entity, prop) {
  for (const claim of extractClaims(entity, prop)) {
    const time = claim?.mainsnak?.datavalue?.value?.time;
    const year = normalizeYear(time);
    if (year) return year;
  }
  return null;
}

function extractFirstQuantity(entity, prop) {
  for (const claim of extractClaims(entity, prop)) {
    const amount = claim?.mainsnak?.datavalue?.value?.amount;
    if (typeof amount === 'string') {
      const parsed = Number(amount.replace(/^\+/, ''));
      if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
    }
  }
  return null;
}

function extractFirstString(entity, prop) {
  for (const claim of extractClaims(entity, prop)) {
    const val = claim?.mainsnak?.datavalue?.value;
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`UPSTREAM_${res.status}`);
  return res.json();
}

async function fetchWikidataEntities(ids) {
  const unique = [...new Set(ids)].slice(0, 50);
  if (unique.length === 0) return {};
  const params = new URLSearchParams({
    action: 'wbgetentities',
    ids: unique.join('|'),
    languages: 'es|en',
    props: 'labels|descriptions|claims|sitelinks',
    format: 'json',
  });
  const data = await fetchJson(`${WIKIDATA_API}?${params.toString()}`);
  return data?.entities || {};
}

async function fetchWikipediaSummaryByTitle(title, lang = 'es') {
  if (!title) return null;
  const host = lang === 'en' ? 'en.wikipedia.org' : 'es.wikipedia.org';
  const url = `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.type === 'disambiguation') return null;
    return {
      extract: cleanText(data?.extract, 1500),
      thumbnail: isSafeHttpUrl(data?.thumbnail?.source) ? data.thumbnail.source : null,
      original_image: isSafeHttpUrl(data?.originalimage?.source) ? data.originalimage.source : null,
      wiki_url: isSafeHttpUrl(data?.content_urls?.desktop?.page) ? data.content_urls.desktop.page : null,
    };
  } catch {
    return null;
  }
}

async function fetchBestWikiSummaryForMedia(title, originalTitle, category, entity = null) {
  const esWikiTitle = entity?.sitelinks?.eswiki?.title || null;
  const enWikiTitle = entity?.sitelinks?.enwiki?.title || null;

  if (esWikiTitle) {
    const directEs = await withTimeout(
      fetchWikipediaSummaryByTitle(esWikiTitle, 'es'),
      3000,
      null
    );
    if (directEs?.extract) return directEs;
  }

  const suffixCandidates =
    category === 'series'
      ? [`${title} (serie de televisión)`, `${title} (serie)`, title]
      : [`${title} (película)`, title];

  for (const candidate of [...new Set(suffixCandidates.filter(Boolean))]) {
    const found = await withTimeout(
      fetchWikipediaSummaryByTitle(candidate, 'es'),
      2500,
      null
    );
    if (found?.extract) return found;
  }

  if (enWikiTitle) {
    const directEn = await withTimeout(
      fetchWikipediaSummaryByTitle(enWikiTitle, 'en'),
      2500,
      null
    );
    if (directEn?.extract) return directEn;
  }

  const alt = originalTitle || title;
  if (alt) {
    const enCandidates =
      category === 'series'
        ? [`${alt} (TV series)`, alt]
        : [`${alt} (film)`, alt];
    for (const candidate of [...new Set(enCandidates)]) {
      const foundEn = await withTimeout(
        fetchWikipediaSummaryByTitle(candidate, 'en'),
        2500,
        null
      );
      if (foundEn?.extract) return foundEn;
    }
  }

  return null;
}

async function fetchTvMazeSummary(title, originalTitle, category) {
  if (category === 'movie') return null;
  const queries = [...new Set([originalTitle, title].filter(Boolean))];
  for (const q of queries) {
    try {
      const res = await fetch(`${TVMAZE_SINGLE_SEARCH}?q=${encodeURIComponent(q)}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.summary) {
        const plain = cleanText(String(data.summary).replace(/<[^>]+>/g, ' '), 1500);
        if (plain && plain.length > 25) return plain;
      }
    } catch {
      // Ignorar fallo individual
    }
  }
  return null;
}

async function queryWikiTitleToQid(apiBase, title) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      titles: title,
      prop: 'pageprops',
      ppprop: 'wikibase_item',
      format: 'json',
      redirects: '1',
    });
    const data = await fetchJson(`${apiBase}?${params.toString()}`);
    const pages = Object.values(data?.query?.pages || {});
    const qid = pages[0]?.pageprops?.wikibase_item;
    return typeof qid === 'string' && /^Q\d+$/.test(qid) ? qid : null;
  } catch {
    return null;
  }
}

async function resolveWikipediaTitleToQid(title) {
  if (!title) return null;
  const fromEs = await queryWikiTitleToQid(WIKIPEDIA_ES_API, title);
  if (fromEs) return fromEs;
  return queryWikiTitleToQid(WIKIPEDIA_EN_API, title);
}

async function findCatalogRow(adminDb, { catalogId, externalId, title }) {
  if (catalogId) {
    const { data } = await adminDb
      .from('global_catalog')
      .select('*')
      .eq('id', catalogId)
      .maybeSingle();
    if (data) return data;
  }

  if (externalId) {
    const { data } = await adminDb
      .from('global_catalog')
      .select('*')
      .eq('external_id', externalId)
      .limit(1);
    if (Array.isArray(data) && data[0]) return data[0];
  }

  if (title) {
    const cleanLookup = title.replace(/[(),%*"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
    const { data } = await adminDb
      .from('global_catalog')
      .select('*')
      .ilike('title', cleanLookup)
      .limit(1);
    if (Array.isArray(data) && data[0]) return data[0];
  }

  return null;
}

async function insertIntoGlobalCatalog(adminDb, userDb, payload) {
  const { data: byExt } = await adminDb
    .from('global_catalog')
    .select('*')
    .eq('source', payload.source)
    .eq('external_id', payload.external_id)
    .limit(1);

  if (Array.isArray(byExt) && byExt.length > 0) {
    return byExt[0];
  }

  const firstTry = await adminDb
    .from('global_catalog')
    .insert(payload)
    .select('*')
    .single();

  if (!firstTry.error && firstTry.data) {
    return firstTry.data;
  }

  const minimalPayload = {
    source: 'wikidata',
    external_id: `${payload.source}_${payload.external_id}`.slice(0, 150),
    category: payload.category,
    title: payload.title,
    year: payload.year ?? null,
    synopsis: payload.synopsis ?? null,
    cover_url: payload.cover_url ?? null,
  };

  const secondTry = await adminDb
    .from('global_catalog')
    .insert(minimalPayload)
    .select('*')
    .single();

  if (!secondTry.error && secondTry.data) {
    if (payload.metadata) {
      await adminDb
        .from('global_catalog')
        .update({ metadata: payload.metadata })
        .eq('id', secondTry.data.id);
    }
    return { ...secondTry.data, metadata: payload.metadata || secondTry.data.metadata };
  }

  if (userDb) {
    const userTry = await userDb
      .from('global_catalog')
      .insert(minimalPayload)
      .select('*')
      .single();

    if (!userTry.error && userTry.data) {
      return userTry.data;
    }
  }

  const errObj = secondTry.error || firstTry.error;
  throw new Error(getErrorMessage(errObj, 'No se pudo insertar en global_catalog'));
}

async function maybeAddToUserRoom(auth, body, catalogItem) {
  if (!body.add_to_room || !body.room_id || !catalogItem) return null;

  const { data: membership } = await auth.supabase
    .from('room_members')
    .select('room_id')
    .eq('room_id', body.room_id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!membership) return null;

  const { data: createdItem } = await auth.supabase
    .from('room_items')
    .insert({
      room_id: body.room_id,
      catalog_id: catalogItem.id,
      added_by: auth.user.id,
      category: catalogItem.category,
      title: catalogItem.title,
      year: catalogItem.year,
      duration_minutes: catalogItem.duration_minutes,
      synopsis: catalogItem.synopsis,
      status: 'pending',
    })
    .select('*')
    .single();

  return createdItem || null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const body = req.body || {};
  const adminDb = getSupabaseAdmin();

  // 0. Buscar y guardar automáticamente plataformas habituales + tráiler oficial en castellano
  if (body.action === 'auto_media' || body.action === 'auto_watch_links') {
    try {
      const catalogId = cleanText(body.catalog_id, 80);
      const externalId = cleanText(body.external_id, 150);
      const title = cleanText(body.title, 200);
      const originalTitle = cleanText(body.original_title, 200);
      const year = normalizeYear(body.year);
      const category = body.category === 'series' ? 'series' : 'movie';
      const force = Boolean(body.force);
      const needTrailer = body.action === 'auto_media';

      const existing = await findCatalogRow(adminDb, { catalogId, externalId, title });
      const existingLinks = sanitizeWatchLinks(existing?.metadata?.watch_links);
      const existingTrailer = sanitizeTrailer(existing?.metadata?.trailer);
      const hasVerifiedTrailer = Boolean(existingTrailer && existingTrailer.v >= 2);

      const shouldFetchLinks = force || existingLinks.length === 0;
      const shouldFetchTrailer = needTrailer && (force || !hasVerifiedTrailer);

      if (!shouldFetchLinks && !shouldFetchTrailer) {
        return sendJson(res, 200, {
          ok: true,
          item: existing,
          watch_links: existingLinks,
          trailer: existingTrailer,
        });
      }

      const searchTitle = existing?.title || title;
      const searchOriginal = existing?.original_title || originalTitle || searchTitle;
      const searchYear = existing?.year ?? year;
      const searchCategory = existing?.category || category;

      if (!searchTitle) {
        return sendJson(res, 400, { ok: false, error: 'TITLE_REQUIRED' });
      }

      const [fetchedLinks, fetchedTrailer] = await Promise.all([
        shouldFetchLinks
          ? findStreamingWatchLinks({
              title: searchTitle,
              originalTitle: searchOriginal,
              year: searchYear,
              category: searchCategory,
            })
          : Promise.resolve(existingLinks),
        shouldFetchTrailer
          ? findSpanishMatchedTrailer({
              title: searchTitle,
              originalTitle: searchOriginal,
              year: searchYear,
              category: searchCategory,
            })
          : Promise.resolve(existingTrailer),
      ]);

      const finalLinks = sanitizeWatchLinks(
        fetchedLinks.length > 0 ? fetchedLinks : existingLinks
      );
      const finalTrailer = sanitizeTrailer(fetchedTrailer || existingTrailer);

      if (existing && (finalLinks.length > 0 || finalTrailer)) {
        const prevMeta =
          existing.metadata && typeof existing.metadata === 'object' ? existing.metadata : {};
        const nextMeta = {
          ...prevMeta,
          ...(finalLinks.length > 0 ? { watch_links: finalLinks } : {}),
          ...(finalTrailer ? { trailer: finalTrailer } : {}),
        };

        const { data: updated } = await adminDb
          .from('global_catalog')
          .update({ metadata: nextMeta })
          .eq('id', existing.id)
          .select('*')
          .single();

        return sendJson(res, 200, {
          ok: true,
          item: updated || { ...existing, metadata: nextMeta },
          watch_links: finalLinks,
          trailer: finalTrailer,
        });
      }

      return sendJson(res, 200, {
        ok: true,
        item: existing || null,
        watch_links: finalLinks,
        trailer: finalTrailer,
      });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: getErrorMessage(err, 'AUTO_MEDIA_FAILED'),
      });
    }
  }

  // 0b. Comprobar qué títulos sugeridos por la IA ya están en el catálogo global
  if (body.action === 'check_catalog') {
    try {
      const candidates = Array.isArray(body.items) ? body.items.slice(0, 8) : [];
      const existing = [];

      for (const raw of candidates) {
        const title = cleanText(raw?.title, 200);
        const category =
          raw?.category === 'series' ? 'series' : raw?.category === 'movie' ? 'movie' : null;
        if (!title || !category) continue;

        const cleanTitle = title.replace(/[(),%*"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
        const { data: rows } = await adminDb
          .from('global_catalog')
          .select('id, title, category')
          .eq('category', category)
          .or(`title.ilike.${cleanTitle},original_title.ilike.${cleanTitle}`)
          .limit(1);

        if (Array.isArray(rows) && rows.length > 0) {
          existing.push({ title, category });
        }
      }

      return sendJson(res, 200, { ok: true, existing });
    } catch {
      return sendJson(res, 200, { ok: true, existing: [] });
    }
  }

  // 1. Añadir títulos sugeridos por la IA al catálogo global con sinopsis real + ficha completa
  if (body.action === 'ensure_catalog') {
    try {
      const candidates = Array.isArray(body.items) ? body.items.slice(0, 6) : [];
      const added = [];
      let skipped = 0;

      for (const raw of candidates) {
        const title = cleanText(raw?.title, 200);
        const category =
          raw?.category === 'series' ? 'series' : raw?.category === 'movie' ? 'movie' : null;
        if (!title || !category) continue;

        const cleanTitle = title.replace(/[(),%*"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
        const { data: existingRows } = await adminDb
          .from('global_catalog')
          .select('id, title')
          .eq('category', category)
          .or(`title.ilike.${cleanTitle},original_title.ilike.${cleanTitle}`)
          .limit(1);

        if (Array.isArray(existingRows) && existingRows.length > 0) {
          skipped += 1;
          continue;
        }

        const matches = await withTimeout(
          searchWikidata(title, category).catch(() => []),
          3000,
          []
        );
        const matchedQid =
          Array.isArray(matches) && /^Q\d+$/i.test(matches[0]?.external_id || '')
            ? matches[0].external_id.toUpperCase()
            : null;

        let entity = null;
        if (matchedQid) {
          try {
            const entities = await withTimeout(fetchWikidataEntities([matchedQid]), 3500, {});
            if (entities?.[matchedQid] && entities[matchedQid].missing === undefined) {
              entity = entities[matchedQid];
            }
          } catch {
            entity = null;
          }
        }

        const originalTitle =
          cleanText(extractFirstString(entity, 'P1476'), 200) ||
          cleanText(entity?.labels?.en?.value, 200) ||
          title;

        const year =
          normalizeYear(raw?.year) ||
          extractFirstTimeYear(entity, 'P577') ||
          extractFirstTimeYear(entity, 'P580') ||
          null;

        const durationMinutes =
          category === 'movie' ? extractFirstQuantity(entity, 'P2047') : null;
        const seasons = category === 'series' ? extractFirstQuantity(entity, 'P2437') : null;
        const episodes = category === 'series' ? extractFirstQuantity(entity, 'P1113') : null;

        const genreIds = entity ? extractEntityIds(entity, 'P136').slice(0, 6) : [];
        const directorIds = entity ? extractEntityIds(entity, 'P57').slice(0, 4) : [];

        const [relatedEntities, wikiSummary, tvMazeSynopsis, rawWatchLinks, trailer] =
          await Promise.all([
            genreIds.length + directorIds.length > 0
              ? withTimeout(
                  fetchWikidataEntities([...genreIds, ...directorIds]).catch(() => ({})),
                  2500,
                  {}
                )
              : Promise.resolve({}),
            fetchBestWikiSummaryForMedia(title, originalTitle, category, entity),
            withTimeout(fetchTvMazeSummary(title, originalTitle, category), 2500, null),
            findStreamingWatchLinks({
              title,
              originalTitle,
              year,
              category,
              wikidataEntity: entity,
            }),
            findSpanishMatchedTrailer({
              title,
              originalTitle,
              year,
              category,
              wikidataEntity: entity,
            }),
          ]);

        const watchLinks = sanitizeWatchLinks(rawWatchLinks);

        const genres = genreIds
          .map(
            (id) => relatedEntities[id]?.labels?.es?.value || relatedEntities[id]?.labels?.en?.value
          )
          .filter(Boolean);

        const directors = directorIds
          .map(
            (id) => relatedEntities[id]?.labels?.es?.value || relatedEntities[id]?.labels?.en?.value
          )
          .filter(Boolean);

        const wdImage = entity ? extractFirstString(entity, 'P18') : null;
        const coverUrl =
          wikiSummary?.thumbnail ||
          wikiSummary?.original_image ||
          (wdImage ? commonsImageUrl(wdImage, 700) : null) ||
          (await withTimeout(
            fetchPosterFallback(title, originalTitle, category).catch(() => null),
            3500,
            null
          ));

        const realSynopsis =
          wikiSummary?.extract ||
          tvMazeSynopsis ||
          cleanText(entity?.descriptions?.es?.value, 600) ||
          cleanText(entity?.descriptions?.en?.value, 600) ||
          sanitizeAiFallbackSynopsis(raw?.synopsis) ||
          null;

        const externalId =
          matchedQid ||
          `ai_${category}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        const inserted = await insertIntoGlobalCatalog(adminDb, auth.userSupabase, {
          source: 'wikidata',
          external_id: externalId,
          category,
          title,
          original_title: originalTitle,
          year,
          duration_minutes: durationMinutes,
          seasons,
          episodes,
          synopsis: realSynopsis,
          genres,
          cover_url: coverUrl || null,
          wiki_url:
            wikiSummary?.wiki_url ||
            (matchedQid ? `https://www.wikidata.org/wiki/${matchedQid}` : null),
          metadata: {
            ...(matchedQid ? { wikidata_id: matchedQid } : {}),
            ...(directors.length > 0 ? { directors } : {}),
            ...(watchLinks.length > 0 ? { watch_links: watchLinks } : {}),
            ...(trailer ? { trailer } : {}),
          },
          created_by: auth.user.id,
        });

        if (inserted) {
          added.push(inserted);
        }
      }

      return sendJson(res, 200, { ok: true, added, skipped });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: getErrorMessage(err, 'ENSURE_CATALOG_FAILED'),
      });
    }
  }

  // 2. Editor completo de ficha y portada para administrador
  if (body.action === 'update_item' || body.action === 'set_cover') {
    try {
      const { data: prof, error: profErr } = await auth.supabase
        .from('profiles')
        .select('role')
        .eq('id', auth.user.id)
        .maybeSingle();

      if (profErr) {
        return sendJson(res, 500, { ok: false, error: getErrorMessage(profErr, 'PROFILE_CHECK_FAILED') });
      }
      if (prof?.role !== 'admin') {
        return sendJson(res, 403, { ok: false, error: 'ADMIN_ONLY' });
      }

      const rawCover = cleanText(body.cover_url, 1500);
      const coverUrl = rawCover && isSafeHttpUrl(rawCover) ? rawCover : null;
      const catalogId = cleanText(body.catalog_id, 80);
      const title = cleanText(body.title, 200);
      const category = body.category === 'series' ? 'series' : 'movie';
      const hasWatchLinks = Array.isArray(body.watch_links);
      const watchLinks = hasWatchLinks ? sanitizeWatchLinks(body.watch_links) : null;

      if (!catalogId && !title) {
        return sendJson(res, 400, { ok: false, error: 'TITLE_OR_ID_REQUIRED' });
      }

      const existing = await findCatalogRow(adminDb, {
        catalogId,
        externalId: cleanText(body.external_id, 150),
        title: cleanText(body.match_title, 200) || title,
      });

      if (existing) {
        const prevMeta =
          existing.metadata && typeof existing.metadata === 'object' ? existing.metadata : {};
        const nextMeta = hasWatchLinks
          ? { ...prevMeta, watch_links: watchLinks }
          : prevMeta;

        const fullPatch = {
          cover_url: coverUrl,
          metadata: nextMeta,
        };

        if (body.action === 'update_item') {
          if (title) fullPatch.title = title;
          if (body.original_title !== undefined) {
            fullPatch.original_title = cleanText(body.original_title, 200);
          }
          if (body.category === 'movie' || body.category === 'series') {
            fullPatch.category = body.category;
          }
          if (body.year !== undefined) {
            fullPatch.year = normalizeYear(body.year);
          }
          if (body.duration_minutes !== undefined) {
            fullPatch.duration_minutes = normalizePositiveInt(body.duration_minutes);
          }
          if (body.seasons !== undefined) {
            fullPatch.seasons = normalizePositiveInt(body.seasons);
          }
          if (body.synopsis !== undefined) {
            fullPatch.synopsis = cleanText(body.synopsis, 2500);
          }
          if (Array.isArray(body.genres)) {
            fullPatch.genres = body.genres
              .map((g) => cleanText(String(g), 50))
              .filter(Boolean)
              .slice(0, 10);
          }
        }

        const firstUpdate = await adminDb
          .from('global_catalog')
          .update(fullPatch)
          .eq('id', existing.id)
          .select('*')
          .single();

        if (!firstUpdate.error && firstUpdate.data) {
          return sendJson(res, 200, { ok: true, item: firstUpdate.data });
        }

        const safePatch = {
          cover_url: coverUrl,
          ...(fullPatch.title ? { title: fullPatch.title } : {}),
          ...(fullPatch.category ? { category: fullPatch.category } : {}),
          ...(fullPatch.year !== undefined ? { year: fullPatch.year } : {}),
          ...(fullPatch.duration_minutes !== undefined
            ? { duration_minutes: fullPatch.duration_minutes }
            : {}),
          ...(fullPatch.synopsis !== undefined ? { synopsis: fullPatch.synopsis } : {}),
          ...(fullPatch.genres ? { genres: fullPatch.genres } : {}),
        };

        const fallbackUpdate = await adminDb
          .from('global_catalog')
          .update(safePatch)
          .eq('id', existing.id)
          .select('*')
          .single();

        if (fallbackUpdate.error) {
          throw fallbackUpdate.error;
        }

        if (hasWatchLinks) {
          await adminDb
            .from('global_catalog')
            .update({ metadata: nextMeta })
            .eq('id', existing.id);
        }

        return sendJson(res, 200, {
          ok: true,
          item: { ...fallbackUpdate.data, metadata: nextMeta },
        });
      }

      const cleanGenres = Array.isArray(body.genres)
        ? body.genres.map((g) => cleanText(String(g), 50)).filter(Boolean).slice(0, 10)
        : [];
      const nextMeta = hasWatchLinks ? { watch_links: watchLinks } : {};

      const inserted = await insertIntoGlobalCatalog(adminDb, auth.userSupabase, {
        source: 'wikidata',
        external_id: cleanText(body.external_id, 120) || `manual_${Date.now()}`,
        category,
        title,
        original_title: cleanText(body.original_title, 200) || title,
        year: normalizeYear(body.year),
        duration_minutes: normalizePositiveInt(body.duration_minutes),
        seasons: normalizePositiveInt(body.seasons),
        synopsis: cleanText(body.synopsis, 2500),
        genres: cleanGenres,
        cover_url: coverUrl,
        metadata: nextMeta,
        created_by: auth.user.id,
      });

      return sendJson(res, 200, {
        ok: true,
        item: { ...inserted, metadata: inserted.metadata || nextMeta },
      });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: getErrorMessage(err, 'UPDATE_ITEM_FAILED'),
      });
    }
  }

  // 2b. Eliminar título del catálogo global (solo administrador)
  if (body.action === 'delete_item') {
    try {
      const { data: prof, error: profErr } = await auth.supabase
        .from('profiles')
        .select('role')
        .eq('id', auth.user.id)
        .maybeSingle();

      if (profErr) {
        return sendJson(res, 500, {
          ok: false,
          error: getErrorMessage(profErr, 'PROFILE_CHECK_FAILED'),
        });
      }
      if (prof?.role !== 'admin') {
        return sendJson(res, 403, { ok: false, error: 'ADMIN_ONLY' });
      }

      const catalogId = cleanText(body.catalog_id, 80);
      const externalId = cleanText(body.external_id, 150);
      const title = cleanText(body.title, 200);

      if (!catalogId && !externalId && !title) {
        return sendJson(res, 400, { ok: false, error: 'TITLE_OR_ID_REQUIRED' });
      }

      const existing = await findCatalogRow(adminDb, {
        catalogId,
        externalId,
        title,
      });

      if (!existing) {
        return sendJson(res, 200, {
          ok: true,
          deleted_id: catalogId || null,
          not_in_db: true,
        });
      }

      await adminDb
        .from('room_items')
        .update({ catalog_id: null })
        .eq('catalog_id', existing.id);

      const { error: deleteErr } = await adminDb
        .from('global_catalog')
        .delete()
        .eq('id', existing.id);

      if (deleteErr) {
        throw deleteErr;
      }

      return sendJson(res, 200, {
        ok: true,
        deleted_id: existing.id,
        deleted_title: existing.title,
      });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: getErrorMessage(err, 'DELETE_ITEM_FAILED'),
      });
    }
  }

  // 3. Guardado directo de resultados de TVMaze / iTunes
  const source = cleanText(body.source, 40) || 'wikidata';
  const fallbackTitle = cleanText(body.title, 200);
  let externalId = cleanText(body.external_id, 160) || fallbackTitle;
  if (!externalId) {
    return sendJson(res, 400, { ok: false, error: 'EXTERNAL_ID_REQUIRED' });
  }

  try {
    if (source === 'tvmaze' || source === 'itunes') {
      const category = body.category === 'series' ? 'series' : 'movie';
      const title = fallbackTitle || externalId;
      const originalTitle = cleanText(body.original_title, 200) || title;
      const year = normalizeYear(body.year);
      const rawCover = cleanText(body.cover_url, 1500);

      const [coverUrl, rawWatchLinks, trailer] = await Promise.all([
        rawCover && isSafeHttpUrl(rawCover)
          ? Promise.resolve(rawCover)
          : withTimeout(fetchPosterFallback(title, originalTitle, category), 3500, null),
        findStreamingWatchLinks({ title, originalTitle, year, category }),
        findSpanishMatchedTrailer({ title, originalTitle, year, category }),
      ]);

      const watchLinks = sanitizeWatchLinks(rawWatchLinks);

      const catalogItem = await insertIntoGlobalCatalog(adminDb, auth.userSupabase, {
        source,
        external_id: externalId,
        category,
        title,
        original_title: originalTitle,
        year,
        duration_minutes: normalizePositiveInt(body.duration_minutes),
        synopsis: cleanText(body.synopsis, 2000),
        genres: Array.isArray(body.genres) ? body.genres.slice(0, 8) : [],
        cover_url: coverUrl || null,
        wiki_url: isSafeHttpUrl(body.wiki_url) ? body.wiki_url : null,
        metadata: {
          ...(watchLinks.length > 0 ? { watch_links: watchLinks } : {}),
          ...(trailer ? { trailer } : {}),
        },
        created_by: auth.user.id,
      });

      const roomItem = await maybeAddToUserRoom(auth, body, catalogItem);
      return sendJson(res, 200, { ok: true, item: catalogItem, room_item: roomItem });
    }

    // 4. Resolución Wikidata / Wikipedia + búsqueda automática de plataformas y tráiler
    let wikidataQid = null;
    if (source !== 'wikipedia' && /^Q\d+$/i.test(externalId)) {
      wikidataQid = externalId.toUpperCase();
    } else {
      wikidataQid = await resolveWikipediaTitleToQid(externalId);
    }

    let entity = null;
    if (wikidataQid) {
      try {
        const entities = await withTimeout(fetchWikidataEntities([wikidataQid]), 4500, {});
        const candidate = entities?.[wikidataQid];
        if (candidate && candidate.missing === undefined) {
          entity = candidate;
        }
      } catch {
        entity = null;
      }
    }

    if (!entity) {
      if (!fallbackTitle) {
        return sendJson(res, 404, { ok: false, error: 'ENTITY_NOT_FOUND' });
      }

      const category = body.category === 'series' ? 'series' : 'movie';
      const originalTitle = cleanText(body.original_title, 200) || fallbackTitle;
      const year = normalizeYear(body.year);

      const wikiFallback = await fetchBestWikiSummaryForMedia(
        fallbackTitle,
        originalTitle,
        category
      );

      const rawCover = cleanText(body.cover_url, 1500);
      const [coverUrl, rawWatchLinks, trailer] = await Promise.all([
        (rawCover && isSafeHttpUrl(rawCover) ? rawCover : null) ||
        wikiFallback?.thumbnail ||
        wikiFallback?.original_image
          ? Promise.resolve(
              (rawCover && isSafeHttpUrl(rawCover) ? rawCover : null) ||
                wikiFallback?.thumbnail ||
                wikiFallback?.original_image
            )
          : withTimeout(fetchPosterFallback(fallbackTitle, originalTitle, category), 3500, null),
        findStreamingWatchLinks({ title: fallbackTitle, originalTitle, year, category }),
        findSpanishMatchedTrailer({ title: fallbackTitle, originalTitle, year, category }),
      ]);

      const watchLinks = sanitizeWatchLinks(rawWatchLinks);

      const safeExtId =
        wikidataQid ||
        `${source}_${externalId}`
          .toLowerCase()
          .replace(/[^a-z0-9_:-]+/g, '_')
          .slice(0, 140);

      const fallbackPayload = {
        source: 'wikidata',
        external_id: safeExtId,
        category,
        title: fallbackTitle,
        original_title: originalTitle,
        year,
        duration_minutes: category === 'movie' ? normalizePositiveInt(body.duration_minutes) : null,
        synopsis: cleanText(body.synopsis, 2000) || wikiFallback?.extract || null,
        genres: Array.isArray(body.genres)
          ? body.genres.map((g) => cleanText(String(g), 50)).filter(Boolean).slice(0, 8)
          : [],
        cover_url: coverUrl || null,
        wiki_url:
          (isSafeHttpUrl(body.wiki_url) ? body.wiki_url : null) ||
          wikiFallback?.wiki_url ||
          null,
        metadata: {
          ...(watchLinks.length > 0 ? { watch_links: watchLinks } : {}),
          ...(trailer ? { trailer } : {}),
        },
        created_by: auth.user.id,
      };

      const catalogItem = await insertIntoGlobalCatalog(adminDb, auth.userSupabase, fallbackPayload);
      const roomItem = await maybeAddToUserRoom(auth, body, catalogItem);
      return sendJson(res, 200, { ok: true, item: catalogItem, room_item: roomItem });
    }

    externalId = wikidataQid;

    const instanceIds = extractEntityIds(entity, 'P31');
    let category = body.category === 'series' || body.category === 'movie' ? body.category : null;
    if (!category) {
      if (instanceIds.some((id) => SERIES_QIDS.has(id))) category = 'series';
      else category = 'movie';
    }

    const title =
      fallbackTitle ||
      cleanText(entity?.labels?.es?.value, 200) ||
      cleanText(entity?.labels?.en?.value, 200) ||
      externalId;
    const originalTitle =
      cleanText(body.original_title, 200) ||
      cleanText(extractFirstString(entity, 'P1476'), 200) ||
      cleanText(entity?.labels?.en?.value, 200) ||
      null;

    const year =
      normalizeYear(body.year) ||
      extractFirstTimeYear(entity, 'P577') ||
      extractFirstTimeYear(entity, 'P580') ||
      null;
    const durationMinutes =
      category === 'movie'
        ? normalizePositiveInt(body.duration_minutes) || extractFirstQuantity(entity, 'P2047')
        : null;
    const seasons = category === 'series' ? extractFirstQuantity(entity, 'P2437') : null;
    const episodes = category === 'series' ? extractFirstQuantity(entity, 'P1113') : null;

    const genreIds = extractEntityIds(entity, 'P136').slice(0, 6);
    const directorIds = extractEntityIds(entity, 'P57').slice(0, 4);
    const relatedEntities = await fetchWikidataEntities([...genreIds, ...directorIds]);

    const bodyGenres = Array.isArray(body.genres)
      ? body.genres.map((g) => cleanText(String(g), 50)).filter(Boolean).slice(0, 8)
      : [];
    const wdGenres = genreIds
      .map((id) => relatedEntities[id]?.labels?.es?.value || relatedEntities[id]?.labels?.en?.value)
      .filter(Boolean);
    const genres = bodyGenres.length > 0 ? bodyGenres : wdGenres;

    const directors = directorIds
      .map((id) => relatedEntities[id]?.labels?.es?.value || relatedEntities[id]?.labels?.en?.value)
      .filter(Boolean);

    const wikiSummary = await fetchBestWikiSummaryForMedia(
      title,
      originalTitle,
      category,
      entity
    );

    const rawBodyCover = cleanText(body.cover_url, 1500);
    const wdImage = extractFirstString(entity, 'P18');

    const [coverUrl, rawWatchLinks, trailer] = await Promise.all([
      (rawBodyCover && isSafeHttpUrl(rawBodyCover) ? rawBodyCover : null) ||
      wikiSummary?.thumbnail ||
      wikiSummary?.original_image ||
      (wdImage ? commonsImageUrl(wdImage, 700) : null)
        ? Promise.resolve(
            (rawBodyCover && isSafeHttpUrl(rawBodyCover) ? rawBodyCover : null) ||
              wikiSummary?.thumbnail ||
              wikiSummary?.original_image ||
              (wdImage ? commonsImageUrl(wdImage, 700) : null)
          )
        : withTimeout(fetchPosterFallback(title, originalTitle, category), 3500, null),
      findStreamingWatchLinks({
        title,
        originalTitle,
        year,
        category,
        wikidataEntity: entity,
      }),
      findSpanishMatchedTrailer({
        title,
        originalTitle,
        year,
        category,
        wikidataEntity: entity,
      }),
    ]);

    const watchLinks = sanitizeWatchLinks(rawWatchLinks);

    const synopsis =
      cleanText(body.synopsis, 2000) ||
      wikiSummary?.extract ||
      cleanText(entity?.descriptions?.es?.value, 600) ||
      cleanText(entity?.descriptions?.en?.value, 600) ||
      null;

    const catalogPayload = {
      source: 'wikidata',
      external_id: externalId,
      category,
      title,
      original_title: originalTitle,
      year,
      duration_minutes: durationMinutes,
      seasons,
      episodes,
      synopsis,
      genres,
      tags: instanceIds.some((id) => MOVIE_QIDS.has(id)) ? ['cine'] : [],
      cover_url: coverUrl,
      wiki_url:
        (isSafeHttpUrl(body.wiki_url) ? body.wiki_url : null) ||
        wikiSummary?.wiki_url ||
        `https://www.wikidata.org/wiki/${externalId}`,
      metadata: {
        wikidata_id: externalId,
        directors,
        resolved_from: source,
        ...(watchLinks.length > 0 ? { watch_links: watchLinks } : {}),
        ...(trailer ? { trailer } : {}),
      },
      created_by: auth.user.id,
    };

    const { data: existingRows } = await adminDb
      .from('global_catalog')
      .select('*')
      .eq('source', 'wikidata')
      .eq('external_id', externalId)
      .limit(1);

    const existingCatalog = Array.isArray(existingRows) ? existingRows[0] : null;
    let catalogItem = existingCatalog;

    if (existingCatalog) {
      const prevMeta =
        existingCatalog.metadata && typeof existingCatalog.metadata === 'object'
          ? existingCatalog.metadata
          : {};
      const existingWatchLinks = sanitizeWatchLinks(prevMeta.watch_links);
      const mergedWatchLinks =
        existingWatchLinks.length > 0 ? existingWatchLinks : watchLinks;
      const existingTrailer = sanitizeTrailer(prevMeta.trailer);
      const mergedTrailer =
        (existingTrailer && existingTrailer.v >= 2 ? existingTrailer : null) || trailer;

      const { data: updated } = await adminDb
        .from('global_catalog')
        .update({
          category: existingCatalog.category || category,
          title: existingCatalog.title || title,
          synopsis: existingCatalog.synopsis || synopsis,
          genres: existingCatalog.genres?.length ? existingCatalog.genres : genres,
          cover_url: existingCatalog.cover_url || coverUrl,
          wiki_url: existingCatalog.wiki_url || catalogPayload.wiki_url,
          metadata: {
            ...prevMeta,
            ...(mergedWatchLinks.length > 0 ? { watch_links: mergedWatchLinks } : {}),
            ...(mergedTrailer ? { trailer: mergedTrailer } : {}),
          },
        })
        .eq('id', existingCatalog.id)
        .select('*')
        .single();
      catalogItem = updated || existingCatalog;
    } else {
      catalogItem = await insertIntoGlobalCatalog(adminDb, auth.userSupabase, catalogPayload);
    }

    const roomItem = await maybeAddToUserRoom(auth, body, catalogItem);
    return sendJson(res, 200, { ok: true, item: catalogItem, room_item: roomItem });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: getErrorMessage(err, 'RESOLVE_FAILED'),
    });
  }
}