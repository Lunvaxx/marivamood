import { ALL_CATEGORIES, requireUser, sanitizeText } from './_lib/supabase.js';
import { searchWikidata, searchWikipedia } from './_lib/wikimedia.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const q = sanitizeText(String(req.query.q || ''), 100);
  const rawCategory = String(req.query.category || '').trim();
  const category = ALL_CATEGORIES.has(rawCategory) ? rawCategory : null;
  const forceRemote = req.query.remote === '1' || req.query.remote === 'true';

  if (q.length < 2) {
    return res.status(400).json({ ok: false, error: 'QUERY_TOO_SHORT' });
  }

  try {
    // 1. Búsqueda rápida en tu propia base de datos
    const cleanPattern = q.replace(/[(),%*"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
    let localResults = [];

    if (cleanPattern) {
      let query = auth.supabase
        .from('global_catalog')
        .select(
          'id, source, external_id, category, title, original_title, year, duration_minutes, seasons, episodes, synopsis, genres, tags, cover_type, cover_url, cover_author, cover_license, wiki_url, metadata'
        )
        .or(`title.ilike.%${cleanPattern}%,original_title.ilike.%${cleanPattern}%`)
        .limit(12);

      if (category) query = query.eq('category', category);

      const { data, error } = await query;
      if (error) throw error;
      localResults = data || [];
    }

    // 2. Solo consultamos fuentes abiertas si faltan resultados o se pulsó buscar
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