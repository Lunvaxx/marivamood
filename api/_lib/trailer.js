import { isSafeHttpUrl } from './supabase.js';

const YOUTUBE_SEARCH_URL = 'https://www.youtube.com/results';
const YOUTUBE_OEMBED_URL = 'https://www.youtube.com/oembed';
const ITUNES_SEARCH_URL = 'https://itunes.apple.com/search';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

function normalizeComparable(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function verifyYoutubeEmbed(videoId) {
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  try {
    const res = await fetch(
      `${YOUTUBE_OEMBED_URL}?url=${encodeURIComponent(watchUrl)}&format=json`,
      { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    return {
      url: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
      type: 'youtube',
    };
  } catch {
    return null;
  }
}

async function searchYoutubeTrailer(queryText) {
  if (!queryText) return null;

  try {
    const res = await fetch(
      `${YOUTUBE_SEARCH_URL}?search_query=${encodeURIComponent(queryText)}`,
      {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
        },
      }
    );
    if (!res.ok) return null;

    const html = await res.text();
    const matches = [...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)];
    const uniqueIds = [];
    const seen = new Set();

    for (const m of matches) {
      const id = m[1];
      if (!seen.has(id)) {
        seen.add(id);
        uniqueIds.push(id);
      }
      if (uniqueIds.length >= 4) break;
    }

    for (const id of uniqueIds) {
      const verified = await withTimeout(verifyYoutubeEmbed(id), 2000, null);
      if (verified) return verified;
    }
  } catch {
    // Continuar con el siguiente origen
  }

  return null;
}

async function searchItunesPreviewTrailer(title, originalTitle, year, category) {
  if (category === 'series') return null;
  const queries = [...new Set([originalTitle, title].filter(Boolean))];

  for (const term of queries) {
    try {
      const params = new URLSearchParams({
        term,
        country: 'es',
        media: 'movie',
        entity: 'movie',
        limit: '5',
      });
      const res = await fetch(`${ITUNES_SEARCH_URL}?${params.toString()}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      if (!res.ok) continue;

      const data = await res.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      const normQueries = queries.map(normalizeComparable);

      for (const item of results) {
        if (!isSafeHttpUrl(item?.previewUrl)) continue;
        const cand = normalizeComparable(item.trackName || '');
        const titleOk = normQueries.some(
          (nq) => nq && (cand === nq || cand.includes(nq) || nq.includes(cand))
        );
        if (!titleOk) continue;

        if (year && item.releaseDate) {
          const itemYear = Number(String(item.releaseDate).slice(0, 4));
          if (Number.isFinite(itemYear) && Math.abs(itemYear - Number(year)) > 1) {
            continue;
          }
        }

        return {
          url: item.previewUrl,
          type: 'video',
        };
      }
    } catch {
      // Ignorar fallo individual
    }
  }

  return null;
}

export async function findTrailerMedia({
  title,
  originalTitle = null,
  year = null,
  category = 'movie',
  wikidataEntity = null,
}) {
  // 1. Propiedad P1651 de Wikidata (ID de vídeo de YouTube oficial)
  const wdClaims = Array.isArray(wikidataEntity?.claims?.P1651)
    ? wikidataEntity.claims.P1651
    : [];
  for (const claim of wdClaims) {
    const ytId = claim?.mainsnak?.datavalue?.value;
    if (typeof ytId === 'string') {
      const verified = await withTimeout(verifyYoutubeEmbed(ytId.trim()), 2000, null);
      if (verified) return verified;
    }
  }

  // 2. Búsqueda de tráiler oficial en español e inglés
  const queries = [];
  if (title) {
    queries.push(`${title} ${year || ''} trailer oficial español`.replace(/\s+/g, ' ').trim());
  }
  const alt = originalTitle || title;
  if (alt) {
    queries.push(`${alt} ${year || ''} official trailer`.replace(/\s+/g, ' ').trim());
  }

  for (const q of [...new Set(queries)]) {
    const found = await withTimeout(searchYoutubeTrailer(q), 3500, null);
    if (found) return found;
  }

  // 3. Respaldo MP4 oficial de Apple/iTunes para películas
  return withTimeout(
    searchItunesPreviewTrailer(title, originalTitle, year, category),
    2500,
    null
  );
}