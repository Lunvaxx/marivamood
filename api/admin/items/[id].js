import {
  ALL_CATEGORIES,
  isSafeHttpUrl,
  isValidUuid,
  readJsonBody,
  requireAdmin,
  sanitizeText,
} from '../../_lib/supabase.js';

const COVER_TYPES = new Set(['commons', 'admin', 'generated']);

export default async function handler(req, res) {
  if (req.method !== 'PATCH') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const id = String(req.query.id || '').trim();
  if (!isValidUuid(id)) {
    return res.status(400).json({ ok: false, error: 'INVALID_ID' });
  }

  const body = readJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'INVALID_JSON' });
  }

  const updates = {};

  if (body.title !== undefined) {
    const clean = sanitizeText(body.title, 160);
    if (!clean) return res.status(400).json({ ok: false, error: 'INVALID_TITLE' });
    updates.title = clean;
  }

  if (body.original_title !== undefined) {
    updates.original_title = body.original_title ? sanitizeText(body.original_title, 160) : null;
  }

  if (body.category !== undefined) {
    if (!ALL_CATEGORIES.has(body.category)) {
      return res.status(400).json({ ok: false, error: 'INVALID_CATEGORY' });
    }
    updates.category = body.category;
  }

  if (body.year !== undefined) {
    updates.year = body.year === null ? null : Number(body.year);
  }

  if (body.duration_minutes !== undefined) {
    updates.duration_minutes = body.duration_minutes === null ? null : Number(body.duration_minutes);
  }

  if (body.seasons !== undefined) {
    updates.seasons = body.seasons === null ? null : Number(body.seasons);
  }

  if (body.episodes !== undefined) {
    updates.episodes = body.episodes === null ? null : Number(body.episodes);
  }

  if (body.synopsis !== undefined) {
    updates.synopsis = body.synopsis ? sanitizeText(body.synopsis, 1000) : null;
  }

  if (Array.isArray(body.genres)) {
    updates.genres = body.genres.map((g) => sanitizeText(String(g), 40)).filter(Boolean).slice(0, 8);
  }

  if (Array.isArray(body.tags)) {
    updates.tags = body.tags.map((t) => sanitizeText(String(t), 30)).filter(Boolean).slice(0, 12);
  }

  if (body.cover_type !== undefined) {
    if (!COVER_TYPES.has(body.cover_type)) {
      return res.status(400).json({ ok: false, error: 'INVALID_COVER_TYPE' });
    }
    updates.cover_type = body.cover_type;
  }

  if (body.cover_url !== undefined) {
    if (body.cover_url && !isSafeHttpUrl(body.cover_url)) {
      return res.status(400).json({ ok: false, error: 'INVALID_COVER_URL' });
    }
    updates.cover_url = body.cover_url || null;
  }

  if (body.cover_author !== undefined) {
    updates.cover_author = body.cover_author ? sanitizeText(body.cover_author, 120) : null;
  }

  if (body.cover_license !== undefined) {
    updates.cover_license = body.cover_license ? sanitizeText(body.cover_license, 80) : null;
  }

  if (body.wiki_url !== undefined) {
    if (body.wiki_url && !isSafeHttpUrl(body.wiki_url)) {
      return res.status(400).json({ ok: false, error: 'INVALID_WIKI_URL' });
    }
    updates.wiki_url = body.wiki_url || null;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ ok: false, error: 'NO_CHANGES' });
  }

  try {
    const { data, error } = await auth.supabase
      .from('global_catalog')
      .update(updates)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ ok: false, error: 'ITEM_NOT_FOUND' });

    return res.status(200).json({ ok: true, item: data });
  } catch (err) {
    console.error('Error en /api/admin/items/[id]:', err);
    return res.status(500).json({ ok: false, error: 'ADMIN_UPDATE_FAILED' });
  }
}