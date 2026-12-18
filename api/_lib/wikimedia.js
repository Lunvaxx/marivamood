import { ALL_CATEGORIES, sanitizeText } from './supabase.js';

const MAX_CONCURRENT = 3;
let activeRequests = 0;
const queue = [];

function runLimited(task) {
  return new Promise((resolve, reject) => {
    const execute = () => {
      activeRequests += 1;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          activeRequests -= 1;
          if (queue.length > 0) {
            const next = queue.shift();
            next();
          }
        });
    };

    if (activeRequests < MAX_CONCURRENT) execute();
    else queue.push(execute);
  });
}

function getUserAgent() {
  return (
    process.env.WIKIMEDIA_USER_AGENT ||
    'MarivaMood/1.0 (https://marivamood.vercel.app; contacto@marivamood.invalid)'
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue) {
  if (!headerValue) return 1500;
  const seconds = Number(headerValue);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 4000);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(dateMs - Date.now(), 500), 4000);
  }
  return 1500;
}

export function stripHtml(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url, retries = 2) {
  return runLimited(async () => {
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const response = await fetch(url, {
        headers: {
          'User-Agent': getUserAgent(),
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });

      if (response.status === 429 || response.status === 503) {
        if (attempt < retries) {
          const waitMs = parseRetryAfterMs(response.headers.get('retry-after'));
          await sleep(waitMs);
          continue;
        }
        const err = new Error('WIKIMEDIA_RATE_LIMIT');
        err.status = 429;
        throw err;
      }

      if (response.status === 404) return null;

      if (!response.ok) {
        const err = new Error(`WIKIMEDIA_HTTP_${response.status}`);
        err.status = 502;
        throw err;
      }

      return response.json();
    }
    return null;
  });
}

// Mapa rápido de tipos de Wikidata (propiedad P31) a nuestras categorías
const P31_CATEGORY_MAP = {
  Q11424: 'movie',       // película
  Q202866: 'movie',      // película de animación
  Q24869: 'movie',       // largometraje
  Q229390: 'movie',      // película 3D
  Q5398426: 'series',    // serie de televisión
  Q117467246: 'series',  // serie animada
  Q63952888: 'series',   // serie de anime
  Q1259759: 'series',    // miniserie
  Q7889: 'videogame',    // videojuego
  Q7058673: 'videogame', // videojuego multijugador
  Q131436: 'boardgame',  // juego de mesa
  Q571: 'book',          // libro
  Q7725634: 'book',      // obra literaria
  Q1004: 'book',         // cómic
  Q21198342: 'book',     // manga
  Q24634210: 'book',     // podcast
  Q482994: 'music',      // álbum
  Q134556: 'music',      // sencillo
  Q208569: 'music',      // álbum de estudio
  Q11707: 'food',        // restaurante
  Q515: 'travel',        // ciudad
  Q3957: 'travel',       // localidad
  Q570116: 'travel',     // atracción turística
  Q6256: 'travel',       // país
};

function detectCategory(p31Ids, preferredCategory) {
  for (const id of p31Ids) {
    if (P31_CATEGORY_MAP[id]) return P31_CATEGORY_MAP[id];
  }
  if (preferredCategory && ALL_CATEGORIES.has(preferredCategory)) {
    return preferredCategory;
  }
  return 'plan';
}

function getClaimEntityIds(claims, prop, max = 5) {
  const list = claims?.[prop] || [];
  const ids = [];
  for (const item of list) {
    const id = item?.mainsnak?.datavalue?.value?.id;
    if (id && !ids.includes(id)) ids.push(id);
    if (ids.length >= max) break;
  }
  return ids;
}

function getYearFromClaims(claims) {
  const timeVal =
    claims?.P577?.[0]?.mainsnak?.datavalue?.value?.time ||
    claims?.P580?.[0]?.mainsnak?.datavalue?.value?.time;

  if (typeof timeVal !== 'string') return null;
  const match = timeVal.match(/^[+-]?(\d{4})-/);
  if (!match) return null;
  const year = Number(match[1]);
  return year >= 1800 && year <= 2100 ? year : null;
}

function getDurationMinutes(claims) {
  const val = claims?.P2047?.[0]?.mainsnak?.datavalue?.value;
  const amount = Number(val?.amount);
  if (!amount || Number.isNaN(amount) || amount <= 0) return null;

  const unit = val?.unit || '';
  let minutes = amount;
  if (unit.endsWith('/Q11574')) minutes = amount / 60;      // segundos
  else if (unit.endsWith('/Q25235')) minutes = amount * 60; // horas

  const rounded = Math.round(minutes);
  return rounded >= 1 && rounded <= 10000 ? rounded : null;
}

function getPositiveIntClaim(claims, prop) {
  const raw = claims?.[prop]?.[0]?.mainsnak?.datavalue?.value?.amount;
  const num = Number(raw);
  if (!num || Number.isNaN(num) || num <= 0) return null;
  const rounded = Math.round(num);
  return rounded <= 10000 ? rounded : null;
}

export async function searchWikidata(query, limit = 8) {
  const url =
    `https://www.wikidata.org/w/api.php?action=wbsearchentities` +
    `&search=${encodeURIComponent(query)}` +
    `&language=es&uselang=es&format=json&limit=${limit}`;

  const data = await fetchJson(url);
  const results = data?.search || [];

  return results.map((item) => ({
    source: 'wikidata',
    external_id: item.id,
    title: sanitizeText(item.label || query, 160),
    description: sanitizeText(item.description || '', 220),
    wiki_url: item.concepturi || `https://www.wikidata.org/wiki/${item.id}`,
  }));
}

export async function searchWikipedia(query, limit = 6) {
  const url =
    `https://es.wikipedia.org/w/api.php?action=query&list=search` +
    `&srsearch=${encodeURIComponent(query)}` +
    `&srlimit=${limit}&format=json&utf8=1`;

  const data = await fetchJson(url);
  const results = data?.query?.search || [];

  return results.map((item) => ({
    source: 'wikipedia',
    external_id: sanitizeText(item.title, 160),
    title: sanitizeText(item.title, 160),
    description: sanitizeText(stripHtml(item.snippet || ''), 220),
    wiki_url: `https://es.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
  }));
}

async function getEntityLabels(ids) {
  const valid = [...new Set(ids)].filter((id) => /^Q\d+$/.test(id)).slice(0, 25);
  if (valid.length === 0) return {};

  const url =
    `https://www.wikidata.org/w/api.php?action=wbgetentities` +
    `&ids=${encodeURIComponent(valid.join('|'))}` +
    `&props=labels&languages=es|en&format=json`;

  const data = await fetchJson(url);
  const entities = data?.entities || {};
  const map = {};

  for (const id of valid) {
    const labels = entities[id]?.labels;
    const text = labels?.es?.value || labels?.en?.value;
    if (text) map[id] = sanitizeText(text, 80);
  }
  return map;
}

async function getWikipediaSummary(pageTitle) {
  if (!pageTitle) return null;
  const slug = encodeURIComponent(pageTitle.replace(/ /g, '_'));
  const url = `https://es.wikipedia.org/api/rest_v1/page/summary/${slug}`;

  try {
    const data = await fetchJson(url, 1);
    if (!data) return null;
    return {
      title: sanitizeText(data.title || pageTitle, 160),
      extract: sanitizeText(data.extract || '', 700),
      wiki_url: data.content_urls?.desktop?.page || `https://es.wikipedia.org/wiki/${slug}`,
      wikibase_item: data.wikibase_item || null,
    };
  } catch {
    return null;
  }
}

async function getCommonsImageInfo(fileName) {
  if (!fileName) return null;
  const cleanFile = fileName.replace(/^File:/i, '').trim();
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query` +
    `&titles=${encodeURIComponent(`File:${cleanFile}`)}` +
    `&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=600&format=json`;

  try {
    const data = await fetchJson(url, 1);
    const pages = Object.values(data?.query?.pages || {});
    const info = pages[0]?.imageinfo?.[0];
    if (!info) return null;

    const imageUrl = info.thumburl || info.url;
    if (!imageUrl || !imageUrl.startsWith('https://')) return null;

    const meta = info.extmetadata || {};
    const license = sanitizeText(
      stripHtml(meta.LicenseShortName?.value || meta.UsageTerms?.value || ''),
      80
    );
    const lowerLicense = license.toLowerCase();

    // Descartamos imágenes sin licencia clara o no libres
    if (!license || lowerLicense.includes('fair use') || lowerLicense.includes('non-free')) {
      return null;
    }

    const author = sanitizeText(stripHtml(meta.Artist?.value || 'Wikimedia Commons'), 120);
    return { url: imageUrl, author, license };
  } catch {
    return null;
  }
}

export async function resolveFromWikidata(qid, preferredCategory) {
  if (!/^Q\d+$/.test(qid)) {
    const err = new Error('INVALID_WIKIDATA_ID');
    err.status = 400;
    throw err;
  }

  const url =
    `https://www.wikidata.org/w/api.php?action=wbgetentities` +
    `&ids=${encodeURIComponent(qid)}` +
    `&props=labels|descriptions|claims|sitelinks&languages=es|en&sitefilter=eswiki&format=json`;

  const data = await fetchJson(url);
  const entity = data?.entities?.[qid];
  if (!entity || entity.missing !== undefined) {
    const err = new Error('NOT_FOUND');
    err.status = 404;
    throw err;
  }

  const claims = entity.claims || {};
  const p31Ids = getClaimEntityIds(claims, 'P31', 8);
  const genreIds = getClaimEntityIds(claims, 'P136', 5);
  const directorIds = getClaimEntityIds(claims, 'P57', 3);

  const esTitle = entity.labels?.es?.value;
  const enTitle = entity.labels?.en?.value;
  const p1476Title = claims?.P1476?.[0]?.mainsnak?.datavalue?.value?.text;
  const eswikiTitle = entity.sitelinks?.eswiki?.title || null;
  const p18File = claims?.P18?.[0]?.mainsnak?.datavalue?.value || null;

  const [labelsMap, wikiSummary, commonsImg] = await Promise.all([
    getEntityLabels([...genreIds, ...directorIds]),
    getWikipediaSummary(eswikiTitle || esTitle),
    getCommonsImageInfo(p18File),
  ]);

  const title = sanitizeText(esTitle || wikiSummary?.title || p1476Title || enTitle || qid, 160);
  const originalTitle = sanitizeText(p1476Title || enTitle || '', 160) || null;
  const descriptionFallback = sanitizeText(entity.descriptions?.es?.value || '', 300) || null;

  return {
    source: 'wikidata',
    external_id: qid,
    category: detectCategory(p31Ids, preferredCategory),
    title,
    original_title: originalTitle,
    year: getYearFromClaims(claims),
    duration_minutes: getDurationMinutes(claims),
    seasons: getPositiveIntClaim(claims, 'P2437'),
    episodes: getPositiveIntClaim(claims, 'P1113'),
    synopsis: wikiSummary?.extract || descriptionFallback,
    genres: genreIds.map((id) => labelsMap[id]).filter(Boolean),
    tags: [],
    cover_type: commonsImg ? 'commons' : 'generated',
    cover_url: commonsImg ? commonsImg.url : null,
    cover_author: commonsImg ? commonsImg.author : null,
    cover_license: commonsImg ? commonsImg.license : null,
    wiki_url: wikiSummary?.wiki_url || `https://www.wikidata.org/wiki/${qid}`,
    metadata: {
      directors: directorIds.map((id) => labelsMap[id]).filter(Boolean),
      p31: p31Ids,
    },
  };
}

export async function resolveFromWikipedia(pageTitle, preferredCategory) {
  const summary = await getWikipediaSummary(pageTitle);
  if (!summary) {
    const err = new Error('NOT_FOUND');
    err.status = 404;
    throw err;
  }

  // Si la página tiene ficha en Wikidata, usamos Wikidata para no crear duplicados
  if (summary.wikibase_item && /^Q\d+$/.test(summary.wikibase_item)) {
    return resolveFromWikidata(summary.wikibase_item, preferredCategory);
  }

  return {
    source: 'wikipedia',
    external_id: summary.title,
    category: preferredCategory && ALL_CATEGORIES.has(preferredCategory) ? preferredCategory : 'plan',
    title: summary.title,
    original_title: null,
    year: null,
    duration_minutes: null,
    seasons: null,
    episodes: null,
    synopsis: summary.extract || null,
    genres: [],
    tags: [],
    cover_type: 'generated',
    cover_url: null,
    cover_author: null,
    cover_license: null,
    wiki_url: summary.wiki_url,
    metadata: {},
  };
}