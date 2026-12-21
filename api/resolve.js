import { getSupabaseAdmin, isSafeHttpUrl, requireUser } from './_lib/supabase.js';
import { fetchPosterFallback, searchWikidata } from './_lib/wikimedia.js';

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const WIKIPEDIA_ES_API = 'https://es.wikipedia.org/w/api.php';
const COMMONS_FILE_PATH = 'https://commons.wikimedia.org/wiki/Special:FilePath/';
const USER_AGENT = 'MarivaMood/1.0 (https://marivamood.vercel.app; contact@marivamood.vercel.app)';

const MOVIE_QIDS = new Set([
  'Q11424', 'Q24862', 'Q93204', 'Q202866', 'Q130232', 'Q29168811', 'Q229390', 'Q506240',
]);

const SERIES_QIDS = new Set([
  'Q5398426', 'Q15416', 'Q1259759', 'Q581714', 'Q63952888', 'Q217178', 'Q526877',
]);

function sendJson(res, status, payload) {
  return res.status(status).json(payload);
}

function cleanText(value, maxLen = 2000) {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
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

async function fetchWikipediaSummaryByTitle(title) {
  if (!title) return null;
  const url = `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.type === 'disambiguation') return null;
    return {
      extract: cleanText(data?.extract, 1200),
      thumbnail: isSafeHttpUrl(data?.thumbnail?.source) ? data.thumbnail.source : null,
      original_image: isSafeHttpUrl(data?.originalimage?.source) ? data.originalimage.source : null,
      wiki_url: isSafeHttpUrl(data?.content_urls?.desktop?.page) ? data.content_urls.desktop.page : null,
    };
  } catch {
    return null;
  }
}

async function resolveWikipediaTitleToQid(title) {
  const params = new URLSearchParams({
    action: 'query',
    titles: title,
    prop: 'pageprops',
    ppprop: 'wikibase_item',
    format: 'json',
    redirects: '1',
  });
  const data = await fetchJson(`${WIKIPEDIA_ES_API}?${params.toString()}`);
  const pages = Object.values(data?.query?.pages || {});
  const qid = pages[0]?.pageprops?.wikibase_item;
  return typeof qid === 'string' && /^Q\d+$/.test(qid) ? qid : null;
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

  // 0. Comprobar qué títulos sugeridos por la IA ya están en el catálogo global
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

  // 1. Añadir títulos sugeridos por la IA al catálogo global para todos los usuarios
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

        let externalId = null;
        try {
          const matches = await withTimeout(searchWikidata(title, category), 4000, []);
          if (Array.isArray(matches) && matches[0]?.external_id) {
            externalId = matches[0].external_id;
          }
        } catch {
          // Continuar con ID generado
        }

        if (externalId) {
          const { data: byExt } = await adminDb
            .from('global_catalog')
            .select('id, title')
            .eq('source', 'wikidata')
            .eq('external_id', externalId)
            .limit(1);

          if (Array.isArray(byExt) && byExt.length > 0) {
            skipped += 1;
            continue;
          }
        } else {
          externalId = `ai_${category}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        }

        const coverUrl = await withTimeout(
          fetchPosterFallback(title, title, category).catch(() => null),
          4500,
          null
        );
        const year = normalizeYear(raw?.year);
        const synopsis = cleanText(raw?.synopsis, 1500);

        const { data: inserted, error: insertErr } = await adminDb
          .from('global_catalog')
          .upsert(
            {
              source: 'wikidata',
              external_id: externalId,
              category,
              title,
              original_title: title,
              year,
              synopsis,
              genres: [],
              cover_type: coverUrl ? 'wikidata_commons' : null,
              cover_url: coverUrl || null,
              created_by: auth.user.id,
            },
            { onConflict: 'source,external_id', ignoreDuplicates: true }
          )
          .select('*')
          .maybeSingle();

        if (insertErr) throw insertErr;
        if (inserted) {
          added.push(inserted);
        } else {
          skipped += 1;
        }
      }

      return sendJson(res, 200, { ok: true, added, skipped });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: 'ENSURE_CATALOG_FAILED',
        detail: err?.message || 'UNKNOWN_ERROR',
      });
    }
  }

  // 2. Editor de portada exclusivo para administrador
  if (body.action === 'set_cover') {
    try {
      const { data: prof, error: profErr } = await auth.supabase
        .from('profiles')
        .select('role')
        .eq('id', auth.user.id)
        .maybeSingle();

      if (profErr) {
        return sendJson(res, 500, { ok: false, error: 'PROFILE_CHECK_FAILED', detail: profErr.message });
      }
      if (prof?.role !== 'admin') {
        return sendJson(res, 403, { ok: false, error: 'ADMIN_ONLY' });
      }

      const rawCover = cleanText(body.cover_url, 1500);
      const coverUrl = rawCover && isSafeHttpUrl(rawCover) ? rawCover : null;
      const catalogId = cleanText(body.catalog_id, 80);
      const title = cleanText(body.title, 200);
      const category = body.category === 'series' ? 'series' : 'movie';

      if (!catalogId && !title) {
        return sendJson(res, 400, { ok: false, error: 'TITLE_OR_ID_REQUIRED' });
      }

      let existing = null;
      if (catalogId) {
        const { data } = await adminDb
          .from('global_catalog')
          .select('*')
          .eq('id', catalogId)
          .maybeSingle();
        existing = data || null;
      }

      if (!existing && title) {
        const { data } = await adminDb
          .from('global_catalog')
          .select('*')
          .ilike('title', title)
          .eq('category', category)
          .limit(1);
        existing = Array.isArray(data) ? data[0] : null;
      }

      if (existing) {
        const { data: updated } = await adminDb
          .from('global_catalog')
          .update({
            cover_url: coverUrl,
            cover_type: coverUrl ? 'custom_admin' : null,
          })
          .eq('id', existing.id)
          .select('*')
          .single();
        return sendJson(res, 200, { ok: true, item: updated || existing });
      }

      const { data: inserted } = await adminDb
        .from('global_catalog')
        .insert({
          source: cleanText(body.source, 40) || 'wikidata',
          external_id: cleanText(body.external_id, 120) || `custom_${Date.now()}`,
          category,
          title,
          original_title: cleanText(body.original_title, 200),
          year: normalizeYear(body.year),
          duration_minutes: normalizePositiveInt(body.duration_minutes),
          seasons: normalizePositiveInt(body.seasons),
          synopsis: cleanText(body.synopsis, 2000),
          genres: Array.isArray(body.genres) ? body.genres.slice(0, 8) : [],
          cover_type: coverUrl ? 'custom_admin' : null,
          cover_url: coverUrl,
          created_by: auth.user.id,
        })
        .select('*')
        .single();

      return sendJson(res, 200, { ok: true, item: inserted || null });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: 'SET_COVER_FAILED',
        detail: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
      });
    }
  }

  // 3. Guardado directo de resultados de TVMaze / iTunes
  const source = cleanText(body.source, 40) || 'wikidata';
  let externalId = cleanText(body.external_id, 160);
  if (!externalId) {
    return sendJson(res, 400, { ok: false, error: 'EXTERNAL_ID_REQUIRED' });
  }

  try {
    if (source === 'tvmaze' || source === 'itunes') {
      const category = body.category === 'series' ? 'series' : 'movie';
      const title = cleanText(body.title, 200) || externalId;
      const rawCover = cleanText(body.cover_url, 1500);
      const coverUrl =
        rawCover && isSafeHttpUrl(rawCover)
          ? rawCover
          : await fetchPosterFallback(title, title, category);

      const { data: existingRows } = await adminDb
        .from('global_catalog')
        .select('*')
        .eq('source', source)
        .eq('external_id', externalId)
        .limit(1);

      let catalogItem = Array.isArray(existingRows) ? existingRows[0] : null;

      if (!catalogItem) {
        const { data: inserted } = await adminDb
          .from('global_catalog')
          .insert({
            source,
            external_id: externalId,
            category,
            title,
            original_title: cleanText(body.original_title, 200) || title,
            year: normalizeYear(body.year),
            duration_minutes: normalizePositiveInt(body.duration_minutes),
            synopsis: cleanText(body.synopsis, 2000),
            genres: Array.isArray(body.genres) ? body.genres.slice(0, 8) : [],
            cover_type: coverUrl ? 'wikidata_commons' : null,
            cover_url: coverUrl || null,
            wiki_url: isSafeHttpUrl(body.wiki_url) ? body.wiki_url : null,
            created_by: auth.user.id,
          })
          .select('*')
          .single();
        catalogItem = inserted || null;
      }

      const roomItem = await maybeAddToUserRoom(auth, body, catalogItem);
      return sendJson(res, 200, { ok: true, item: catalogItem, room_item: roomItem });
    }

    // 4. Resolución clásica Wikidata / Wikipedia
    if (source === 'wikipedia' || !/^Q\d+$/i.test(externalId)) {
      const resolvedQid = await resolveWikipediaTitleToQid(externalId);
      if (!resolvedQid) {
        return sendJson(res, 404, { ok: false, error: 'ENTITY_NOT_FOUND' });
      }
      externalId = resolvedQid;
    } else {
      externalId = externalId.toUpperCase();
    }

    const entities = await fetchWikidataEntities([externalId]);
    const entity = entities[externalId];
    if (!entity || entity.missing !== undefined) {
      return sendJson(res, 404, { ok: false, error: 'ENTITY_NOT_FOUND' });
    }

    const instanceIds = extractEntityIds(entity, 'P31');
    let category = body.category === 'series' || body.category === 'movie' ? body.category : null;
    if (!category) {
      if (instanceIds.some((id) => SERIES_QIDS.has(id))) category = 'series';
      else category = 'movie';
    }

    const title =
      cleanText(entity?.labels?.es?.value, 200) ||
      cleanText(entity?.labels?.en?.value, 200) ||
      externalId;
    const originalTitle =
      cleanText(extractFirstString(entity, 'P1476'), 200) ||
      cleanText(entity?.labels?.en?.value, 200) ||
      null;

    const year =
      extractFirstTimeYear(entity, 'P577') ||
      extractFirstTimeYear(entity, 'P580') ||
      null;
    const durationMinutes = category === 'movie' ? extractFirstQuantity(entity, 'P2047') : null;
    const seasons = category === 'series' ? extractFirstQuantity(entity, 'P2437') : null;
    const episodes = category === 'series' ? extractFirstQuantity(entity, 'P1113') : null;

    const genreIds = extractEntityIds(entity, 'P136').slice(0, 6);
    const directorIds = extractEntityIds(entity, 'P57').slice(0, 4);
    const relatedEntities = await fetchWikidataEntities([...genreIds, ...directorIds]);

    const genres = genreIds
      .map((id) => relatedEntities[id]?.labels?.es?.value || relatedEntities[id]?.labels?.en?.value)
      .filter(Boolean);
    const directors = directorIds
      .map((id) => relatedEntities[id]?.labels?.es?.value || relatedEntities[id]?.labels?.en?.value)
      .filter(Boolean);

    const esWikiTitle = entity?.sitelinks?.eswiki?.title || null;
    const wikiSummary = esWikiTitle ? await fetchWikipediaSummaryByTitle(esWikiTitle) : null;

    const wdImage = extractFirstString(entity, 'P18');
    const coverUrl =
      wikiSummary?.thumbnail ||
      wikiSummary?.original_image ||
      (wdImage ? commonsImageUrl(wdImage, 700) : null) ||
      (await fetchPosterFallback(title, originalTitle, category));

    const synopsis =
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
      cover_type: coverUrl ? 'wikidata_commons' : null,
      cover_url: coverUrl,
      wiki_url: wikiSummary?.wiki_url || `https://www.wikidata.org/wiki/${externalId}`,
      metadata: {
        wikidata_id: externalId,
        directors,
        resolved_from: source,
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
      const { data: updated } = await adminDb
        .from('global_catalog')
        .update({
          category: existingCatalog.category || category,
          title: existingCatalog.title || title,
          synopsis: existingCatalog.synopsis || synopsis,
          genres: existingCatalog.genres?.length ? existingCatalog.genres : genres,
          cover_url: existingCatalog.cover_url || coverUrl,
          wiki_url: existingCatalog.wiki_url || catalogPayload.wiki_url,
        })
        .eq('id', existingCatalog.id)
        .select('*')
        .single();
      catalogItem = updated || existingCatalog;
    } else {
      const { data: inserted } = await adminDb
        .from('global_catalog')
        .insert(catalogPayload)
        .select('*')
        .single();
      catalogItem = inserted || null;
    }

    const roomItem = await maybeAddToUserRoom(auth, body, catalogItem);
    return sendJson(res, 200, { ok: true, item: catalogItem, room_item: roomItem });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: 'RESOLVE_FAILED',
      detail: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
    });
  }
}