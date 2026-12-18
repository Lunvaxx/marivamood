import {
  ALL_CATEGORIES,
  FREE_CATEGORIES,
  getRoomMembership,
  isSafeHttpUrl,
  readJsonBody,
  requireUser,
  sanitizeText,
} from './_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const body = readJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'INVALID_JSON' });
  }

  const roomId = body.room_id;
  const category = String(body.category || '').trim();
  const title = sanitizeText(body.title, 160);
  const synopsis = sanitizeText(body.synopsis || '', 700) || null;
  const rawLink = sanitizeText(body.primary_link || '', 500);
  const shareToCatalog = body.share_to_catalog === true;

  if (!ALL_CATEGORIES.has(category) || !title) {
    return res.status(400).json({ ok: false, error: 'INVALID_FIELDS' });
  }

  if (rawLink && !isSafeHttpUrl(rawLink)) {
    return res.status(400).json({ ok: false, error: 'INVALID_URL' });
  }

  const year =
    body.year !== undefined && body.year !== null && body.year !== ''
      ? Number(body.year)
      : null;
  const durationMinutes =
    body.duration_minutes !== undefined &&
    body.duration_minutes !== null &&
    body.duration_minutes !== ''
      ? Number(body.duration_minutes)
      : null;

  const safeYear = year && Number.isInteger(year) && year >= 1800 && year <= 2100 ? year : null;
  const safeDuration =
    durationMinutes && Number.isInteger(durationMinutes) && durationMinutes >= 1 && durationMinutes <= 10000
      ? durationMinutes
      : null;

  const genres = Array.isArray(body.genres)
    ? body.genres.map((g) => sanitizeText(String(g), 40)).filter(Boolean).slice(0, 6)
    : [];
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => sanitizeText(String(t), 30)).filter(Boolean).slice(0, 8)
    : [];

  try {
    const membership = await getRoomMembership(auth.supabase, roomId, auth.user.id);
    if (!membership) {
      return res.status(403).json({ ok: false, error: 'NOT_ROOM_MEMBER' });
    }

    if (!FREE_CATEGORIES.has(category) && !membership.is_pro) {
      return res.status(403).json({
        ok: false,
        error: 'PRO_REQUIRED',
        category,
      });
    }

    let catalogItem = null;
    if (shareToCatalog) {
      const { data: createdCatalog, error: catErr } = await auth.supabase
        .from('global_catalog')
        .insert({
          source: 'community',
          category,
          title,
          year: safeYear,
          duration_minutes: safeDuration,
          synopsis,
          genres,
          tags,
          cover_type: 'generated',
          created_by: auth.user.id,
        })
        .select('*')
        .single();

      if (catErr) throw catErr;
      catalogItem = createdCatalog;
    }

    const { data: roomItem, error: itemErr } = await auth.supabase
      .from('room_items')
      .insert({
        room_id: membership.id,
        catalog_id: catalogItem ? catalogItem.id : null,
        category,
        title,
        year: safeYear,
        duration_minutes: safeDuration,
        synopsis,
        custom_tags: membership.is_pro ? tags : [],
        primary_link: rawLink || null,
        added_by: auth.user.id,
      })
      .select('*')
      .single();

    if (itemErr) throw itemErr;

    await auth.supabase.from('room_activity').insert({
      room_id: membership.id,
      user_id: auth.user.id,
      room_item_id: roomItem.id,
      action: 'item_added',
      category,
      payload: { title, source: 'community' },
    });

    return res.status(201).json({
      ok: true,
      item: roomItem,
      catalog_item: catalogItem,
    });
  } catch (err) {
    console.error('Error en /api/items:', err);
    return res.status(500).json({ ok: false, error: 'CREATE_ITEM_FAILED' });
  }
}