import { ALL_CATEGORIES, requireUser, sanitizeText } from './_lib/supabase.js';
import {
  fetchPosterFallback,
  searchWikidata,
  searchWikipedia,
} from './_lib/wikimedia.js';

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
        const candidates = await searchWikidata(q, 8);
        remoteResults = candidates.length > 0 ? candidates : await searchWikipedia(q, 6);

        const knownKeys = new Set(
          localResults
            .filter((item) => item.external_id)
            .map((item) => `${item.source}:${item.external_id}`)
        );

        remoteResults = remoteResults.filter(
          (item) => !knownKeys.has(`${item.source}:${item.external_id}`)
        );
      } catch (err) {
        if (err.status === 429) remoteLimited = true;
        else console.error('Error buscando en Wikimedia:', err);
      }
    }

    return res.status(200).json({
      ok: true,
      query: q,
      local: localResults,
      remote: remoteResults,
      remote_limited: remoteLimited,
    });
  } catch (err) {
    console.error('Error en /api/search:', err);
    return res.status(500).json({ ok: false, error: 'SEARCH_FAILED' });
  }
}