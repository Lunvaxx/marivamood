import { ALL_CATEGORIES, requireUser, sanitizeText } from './_lib/supabase.js';
import {
  fetchPosterFallback,
  searchWikidata,
  searchWikipedia,
} from './_lib/wikimedia.js';

const USER_AGENT = 'MarivaMood/1.0 (https://marivamood.vercel.app; contact@marivamood.vercel.app)';

const NON_SCREEN_REGEX =
  /\b(videojuego|videojuegos|video game|manga|serie de manga|álbum|album|canción|cancion|sencillo|single|banda sonora|soundtrack|novela|libro|comic|cómic|personaje|episodio|temporada \d+)\b/i;

const SERIES_HINT_REGEX =
  /\b(serie|series|anime|animación japonesa|telenovela|miniserie|sitcom|tv series|television series|animated series)\b/i;

const MOVIE_HINT_REGEX =
  /\b(película|pelicula|film|movie|largometraje|cortometraje|documental)\b/i;

function inferCandidateCategory(item) {
  if (item.category === 'movie' || item.category === 'series') return item.category;
  const desc = `${item.title || ''} ${item.description || ''}`;
  if (SERIES_HINT_REGEX.test(desc)) return 'series';
  if (MOVIE_HINT_REGEX.test(desc)) return 'movie';
  return null;
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchTvMazeSeries(query, limit = 8) {
  try {
    const res = await fetch(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`,
      { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data
      .slice(0, limit)
      .map((entry) => {
        const show = entry?.show;
        if (!show?.id || !show?.name) return null;
        const year = show.premiered ? Number(String(show.premiered).slice(0, 4)) : null;
        const synopsis = stripHtml(show.summary).slice(0, 1000) || null;
        const coverUrl = show.image?.original || show.image?.medium || null;
        const typeLabel = show.type === 'Animation' ? 'Serie de animación / anime' : 'Serie de TV';
        return {
          source: 'tvmaze',
          external_id: String(show.id),
          category: 'series',
          title: show.name,
          original_title: show.name,
          year: Number.isFinite(year) ? year : null,
          synopsis,
          genres: Array.isArray(show.genres) ? show.genres.slice(0, 5) : [],
          cover_url: coverUrl,
          wiki_url: show.url || null,
          description: [typeLabel, year ? `(${year})` : null].filter(Boolean).join(' '),
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function searchItunesMovies(query, limit = 8) {
  try {
    const params = new URLSearchParams({
      term: query,
      media: 'movie',
      entity: 'movie',
      country: 'es',
      limit: String(limit),
    });
    const res = await fetch(`https://itunes.apple.com/search?${params.toString()}`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];

    return results
      .map((m) => {
        if (!m?.trackId || !m?.trackName) return null;
        const year = m.releaseDate ? Number(String(m.releaseDate).slice(0, 4)) : null;
        const durationMinutes =
          typeof m.trackTimeMillis === 'number' && m.trackTimeMillis > 0
            ? Math.round(m.trackTimeMillis / 60000)
            : null;
        const coverUrl =
          typeof m.artworkUrl100 === 'string'
            ? m.artworkUrl100.replace('100x100bb', '600x600bb')
            : null;
        return {
          source: 'itunes',
          external_id: String(m.trackId),
          category: 'movie',
          title: m.trackName,
          original_title: m.trackName,
          year: Number.isFinite(year) ? year : null,
          duration_minutes: durationMinutes,
          synopsis: stripHtml(m.longDescription || m.shortDescription).slice(0, 1000) || null,
          genres: m.primaryGenreName ? [m.primaryGenreName] : [],
          cover_url: coverUrl,
          wiki_url: m.trackViewUrl || null,
          description: ['Película', year ? `(${year})` : null, m.primaryGenreName]
            .filter(Boolean)
            .join(' · '),
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const browse = req.query.browse === '1' || req.query.browse === 'true';
  const posterMode = req.query.poster === '1' || req.query.poster === 'true';
  const rawCategory = String(req.query.category || '').trim();
  const category = ALL_CATEGORIES.has(rawCategory) ? rawCategory : null;

  if (posterMode) {
    const title = sanitizeText(String(req.query.title || ''), 160);
    const originalTitle = sanitizeText(String(req.query.original_title || ''), 160);
    const catalogId = sanitizeText(String(req.query.id || ''), 80);

    if (!title) {
      return res.status(400).json({ ok: false, error: 'MISSING_TITLE' });
    }

    const coverUrl = await fetchPosterFallback(
      title,
      originalTitle,
      category === 'series' ? 'series' : 'movie'
    );

    if (coverUrl && catalogId) {
      await auth.supabase
        .from('global_catalog')
        .update({ cover_url: coverUrl })
        .eq('id', catalogId)
        .is('cover_url', null);
    }

    return res.status(200).json({
      ok: true,
      cover_url: coverUrl || null,
    });
  }

  if (browse) {
    try {
      const query = auth.supabase
        .from('global_catalog')
        .select(
          'id, source, external_id, category, title, original_title, year, duration_minutes, seasons, episodes, synopsis, genres, tags, cover_type, cover_url, cover_author, cover_license, wiki_url, metadata, created_at'
        )
        .in('category', category ? [category] : ['movie', 'series'])
        .order('created_at', { ascending: false })
        .limit(1000);

      const { data, error } = await query;
      if (error) throw error;

      return res.status(200).json({
        ok: true,
        items: data || [],
      });
    } catch (err) {
      console.error('Error listando catálogo en /api/search:', err);
      return res.status(500).json({ ok: false, error: 'CATALOG_BROWSE_FAILED' });
    }
  }

  const q = sanitizeText(String(req.query.q || ''), 100);
  const forceRemote = req.query.remote === '1' || req.query.remote === 'true';

  if (q.length < 2) {
    return res.status(400).json({ ok: false, error: 'QUERY_TOO_SHORT' });
  }

  try {
    const cleanPattern = q.replace(/[(),%*"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
    let localResults = [];

    if (cleanPattern) {
      let query = auth.supabase
        .from('global_catalog')
        .select(
          'id, source, external_id, category, title, original_title, year, duration_minutes, seasons, episodes, synopsis, genres, tags, cover_type, cover_url, cover_author, cover_license, wiki_url, metadata'
        )
        .or(`title.ilike.%${cleanPattern}%,original_title.ilike.%${cleanPattern}%`)
        .limit(16);

      if (category) query = query.eq('category', category);

      const { data, error } = await query;
      if (error) throw error;
      localResults = data || [];
    }

    let remoteResults = [];
    let remoteLimited = false;

    if (forceRemote || localResults.length < 5) {
      try {
        const tasks = [];

        if (category !== 'movie') {
          tasks.push(searchTvMazeSeries(q, 6));
        }
        if (category !== 'series') {
          tasks.push(searchItunesMovies(q, 6));
        }

        const wikidataQuery =
          category === 'movie'
            ? `${q} película`
            : category === 'series'
              ? `${q} serie`
              : q;

        tasks.push(
          searchWikidata(wikidataQuery, 12).then((resWd) =>
            resWd.length > 0 ? resWd : searchWikipedia(wikidataQuery, 8)
          )
        );

        const settled = await Promise.all(tasks);
        const combined = settled.flat();

        const knownKeys = new Set(
          localResults
            .filter((item) => item.external_id)
            .map((item) => `${item.source}:${item.external_id}`)
        );
        const seenRemote = new Set();

        for (const rawItem of combined) {
          const dedupKey = `${rawItem.source}:${rawItem.external_id}`;
          if (knownKeys.has(dedupKey) || seenRemote.has(dedupKey)) continue;

          // Descartar videojuegos, manga, música o libros
          if (NON_SCREEN_REGEX.test(rawItem.description || '')) continue;

          const detectedCategory = inferCandidateCategory(rawItem);
          if (category === 'movie' && detectedCategory === 'series') continue;
          if (category === 'series' && detectedCategory === 'movie') continue;

          seenRemote.add(dedupKey);
          remoteResults.push({
            ...rawItem,
            category: detectedCategory || category || null,
          });
        }
      } catch (err) {
        if (err.status === 429) remoteLimited = true;
        else console.error('Error buscando externamente:', err);
      }
    }

    return res.status(200).json({
      ok: true,
      query: q,
      local: localResults,
      remote: remoteResults.slice(0, 12),
      remote_limited: remoteLimited,
    });
  } catch (err) {
    console.error('Error en /api/search:', err);
    return res.status(500).json({ ok: false, error: 'SEARCH_FAILED' });
  }
}