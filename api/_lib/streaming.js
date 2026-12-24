import { isSafeHttpUrl } from './supabase.js';

const JUSTWATCH_GRAPHQL = 'https://apis.justwatch.com/graphql';
const TVMAZE_SINGLE_SEARCH = 'https://api.tvmaze.com/singlesearch/shows';
const USER_AGENT =
  'MarivaMood/1.0 (https://marivamood.vercel.app; contact@marivamood.vercel.app)';

const PLATFORM_ALIASES = [
  { match: ['netflix'], label: 'Netflix' },
  { match: ['amazon prime', 'prime video', 'amazon video'], label: 'Prime Video' },
  { match: ['disney plus', 'disney+'], label: 'Disney+' },
  { match: ['hbo max', 'max'], label: 'Max' },
  { match: ['movistar plus', 'movistar+'], label: 'Movistar+' },
  { match: ['apple tv plus', 'apple tv+', 'apple itunes', 'apple tv'], label: 'Apple TV+' },
  { match: ['skyshowtime'], label: 'SkyShowtime' },
  { match: ['filmin'], label: 'Filmin' },
  { match: ['crunchyroll'], label: 'Crunchyroll' },
  { match: ['rakuten'], label: 'Rakuten TV' },
  { match: ['atresplayer'], label: 'Atresplayer' },
  { match: ['rtve'], label: 'RTVE Play' },
  { match: ['youtube'], label: 'YouTube' },
  { match: ['pluto tv'], label: 'Pluto TV' },
  { match: ['tivify'], label: 'Tivify' },
];

const DOMAIN_PLATFORMS = [
  { domain: 'netflix.com', label: 'Netflix' },
  { domain: 'primevideo.com', label: 'Prime Video' },
  { domain: 'amazon.es', label: 'Prime Video' },
  { domain: 'disneyplus.com', label: 'Disney+' },
  { domain: 'max.com', label: 'Max' },
  { domain: 'hbomax.com', label: 'Max' },
  { domain: 'movistarplus.es', label: 'Movistar+' },
  { domain: 'tv.apple.com', label: 'Apple TV+' },
  { domain: 'skyshowtime.com', label: 'SkyShowtime' },
  { domain: 'filmin.es', label: 'Filmin' },
  { domain: 'crunchyroll.com', label: 'Crunchyroll' },
  { domain: 'rakuten.tv', label: 'Rakuten TV' },
  { domain: 'atresplayer.com', label: 'Atresplayer' },
  { domain: 'rtve.es', label: 'RTVE Play' },
  { domain: 'youtube.com', label: 'YouTube' },
  { domain: 'youtu.be', label: 'YouTube' },
];

const WIKIDATA_DISTRIBUTOR_QIDS = {
  Q907311: 'Netflix',
  Q1062447: 'Prime Video',
  Q239516: 'Prime Video',
  Q54958752: 'Disney+',
  Q117222668: 'Max',
  Q65678916: 'Max',
  Q20740560: 'Movistar+',
  Q62446736: 'Apple TV+',
  Q114415660: 'SkyShowtime',
  Q3072139: 'Filmin',
  Q1142035: 'Crunchyroll',
};

function normalizeComparable(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titlesMatch(candidateTitle, targetTitles) {
  const cand = normalizeComparable(candidateTitle);
  if (!cand) return false;
  for (const target of targetTitles) {
    const norm = normalizeComparable(target);
    if (!norm) continue;
    if (cand === norm) return true;
    if (cand.length >= 4 && norm.length >= 4) {
      if (cand.startsWith(norm) || norm.startsWith(cand)) return true;
    }
  }
  return false;
}

export function normalizePlatformName(rawName, rawUrl = '') {
  const lower = String(rawName || '').toLowerCase().trim();
  for (const entry of PLATFORM_ALIASES) {
    if (entry.match.some((token) => lower === token || lower.includes(token))) {
      return entry.label;
    }
  }

  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      for (const entry of DOMAIN_PLATFORMS) {
        if (host === entry.domain || host.endsWith(`.${entry.domain}`)) {
          return entry.label;
        }
      }
    } catch {
      // URL no válida
    }
  }

  return String(rawName || '').trim().slice(0, 60);
}

function withTimeout(promise, ms, fallback = []) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function searchJustWatchSpain(title, originalTitle, year, category) {
  const queries = [...new Set([title, originalTitle].filter(Boolean))];
  if (queries.length === 0) return [];

  const gqlQuery = `
    query GetSuggestedTitles($country: Country!, $language: Language!, $first: Int!, $filter: TitleFilter) {
      popularTitles(country: $country, first: $first, filter: $filter) {
        edges {
          node {
            objectType
            content(country: $country, language: $language) {
              title
              originalTitle
              originalReleaseYear
            }
            offers(country: $country, platform: WEB) {
              monetizationType
              standardWebURL
              package {
                clearName
                technicalName
              }
            }
          }
        }
      }
    }
  `;

  for (const queryText of queries) {
    try {
      const res = await fetch(JUSTWATCH_GRAPHQL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: JSON.stringify({
          operationName: 'GetSuggestedTitles',
          variables: {
            country: 'ES',
            language: 'es',
            first: 5,
            filter: {
              searchQuery: queryText,
              ...(category === 'series'
                ? { objectTypes: ['SHOW'] }
                : category === 'movie'
                  ? { objectTypes: ['MOVIE'] }
                  : {}),
            },
          },
          query: gqlQuery,
        }),
      });

      if (!res.ok) continue;
      const json = await res.json();
      const edges = json?.data?.popularTitles?.edges || [];

      for (const edge of edges) {
        const node = edge?.node;
        const content = node?.content;
        if (!content) continue;

        const matchedTitle = titlesMatch(content.title, queries) ||
          titlesMatch(content.originalTitle, queries);
        if (!matchedTitle) continue;

        if (
          year &&
          content.originalReleaseYear &&
          Math.abs(Number(content.originalReleaseYear) - Number(year)) > 1
        ) {
          continue;
        }

        const offers = Array.isArray(node.offers) ? node.offers : [];
        const streamingOffers = offers.filter((o) =>
          ['FLATRATE', 'FREE', 'ADS'].includes(o?.monetizationType)
        );
        const chosenOffers = streamingOffers.length > 0 ? streamingOffers : [];

        const links = [];
        const seen = new Set();

        for (const offer of chosenOffers) {
          const url = String(offer?.standardWebURL || '').trim();
          if (!isSafeHttpUrl(url)) continue;
          const platform = normalizePlatformName(offer?.package?.clearName, url);
          if (!platform || seen.has(platform.toLowerCase())) continue;
          seen.add(platform.toLowerCase());
          links.push({ platform, url });
        }

        if (links.length > 0) {
          return links.slice(0, 6);
        }
      }
    } catch {
      // Continuar con el siguiente origen
    }
  }

  return [];
}

async function searchTvMazePlatform(title, originalTitle, category) {
  if (category === 'movie') return [];
  const queries = [...new Set([originalTitle, title].filter(Boolean))];

  for (const q of queries) {
    try {
      const res = await fetch(`${TVMAZE_SINGLE_SEARCH}?q=${encodeURIComponent(q)}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      if (!res.ok) continue;
      const show = await res.json();
      if (!show?.name || !titlesMatch(show.name, queries)) continue;

      const officialUrl = String(show.officialSite || '').trim();
      const channelName = show.webChannel?.name || show.network?.name || '';
      if (isSafeHttpUrl(officialUrl)) {
        const platform = normalizePlatformName(channelName, officialUrl);
        if (platform) {
          return [{ platform, url: officialUrl }];
        }
      }
    } catch {
      // Ignorar fallo individual
    }
  }

  return [];
}

function extractWikidataPlatformLinks(entity) {
  if (!entity?.claims) return [];

  const officialClaims = Array.isArray(entity.claims.P856) ? entity.claims.P856 : [];
  const officialUrls = officialClaims
    .map((c) => c?.mainsnak?.datavalue?.value)
    .filter((u) => typeof u === 'string' && isSafeHttpUrl(u));

  if (officialUrls.length === 0) return [];

  const distributorIds = [
    ...(Array.isArray(entity.claims.P750) ? entity.claims.P750 : []),
    ...(Array.isArray(entity.claims.P449) ? entity.claims.P449 : []),
  ]
    .map((c) => c?.mainsnak?.datavalue?.value?.id)
    .filter(Boolean);

  const knownPlatformFromClaim = distributorIds
    .map((qid) => WIKIDATA_DISTRIBUTOR_QIDS[qid])
    .find(Boolean);

  const results = [];
  const seen = new Set();

  for (const url of officialUrls) {
    const inferred = normalizePlatformName('', url);
    const platform =
      inferred && !inferred.includes('.') ? inferred : knownPlatformFromClaim || '';
    if (!platform || seen.has(platform.toLowerCase())) continue;
    seen.add(platform.toLowerCase());
    results.push({ platform, url });
  }

  return results.slice(0, 4);
}

export async function findStreamingWatchLinks({
  title,
  originalTitle = null,
  year = null,
  category = 'movie',
  wikidataEntity = null,
}) {
  const wdLinks = extractWikidataPlatformLinks(wikidataEntity);

  const [jwLinks, tvLinks] = await Promise.all([
    withTimeout(searchJustWatchSpain(title, originalTitle, year, category), 3500, []),
    withTimeout(searchTvMazePlatform(title, originalTitle, category), 2500, []),
  ]);

  const merged = [];
  const seen = new Set();

  for (const entry of [...jwLinks, ...tvLinks, ...wdLinks]) {
    if (!entry?.platform || !isSafeHttpUrl(entry?.url)) continue;
    const key = entry.platform.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ platform: entry.platform, url: entry.url });
  }

  return merged.slice(0, 6);
}