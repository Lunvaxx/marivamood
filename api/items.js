import {
  ALL_CATEGORIES,
  FREE_CATEGORIES,
  getRoomMembership,
  getSupabaseAdmin,
  isSafeHttpUrl,
  isValidUuid,
  readJsonBody,
  requireUser,
  sanitizeText,
} from './_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const body = readJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'INVALID_JSON' });
  }

  const adminDb = getSupabaseAdmin();

  // Borrado definitivo de una ficha de la sala
  if (req.method === 'DELETE') {
    const roomId = body.room_id || req.query?.room_id;
    const itemId = body.item_id || req.query?.item_id;

    if (!isValidUuid(roomId) || !isValidUuid(itemId)) {
      return res.status(400).json({ ok: false, error: 'INVALID_IDS' });
    }

    try {
      const membership = await getRoomMembership(adminDb, roomId, auth.user.id);
      if (!membership) {
        return res.status(403).json({ ok: false, error: 'NOT_ROOM_MEMBER' });
      }

      await adminDb.from('list_items').delete().eq('room_item_id', itemId);
      await adminDb.from('item_reviews').delete().eq('room_item_id', itemId);

      const { error: delErr } = await adminDb
        .from('room_items')
        .delete()
        .eq('id', itemId)
        .eq('room_id', roomId);

      if (delErr) throw delErr;

      return res.status(200).json({ ok: true, deleted_id: itemId });
    } catch (err) {
      console.error('Error DELETE /api/items:', err);
      return res.status(500).json({ ok: false, error: 'DELETE_ITEM_FAILED' });
    }
  }

  // Creación de ficha en la sala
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
    durationMinutes &&
    Number.isInteger(durationMinutes) &&
    durationMinutes >= 1 &&
    durationMinutes <= 10000
      ? durationMinutes
      : null;

  const genres = Array.isArray(body.genres)
    ? body.genres.map((g) => sanitizeText(String(g), 40)).filter(Boolean).slice(0, 6)
    : [];
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => sanitizeText(String(t), 30)).filter(Boolean).slice(0, 8)
    : [];

  try {
    const membership = await getRoomMembership(adminDb, roomId, auth.user.id);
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

    // Evitar duplicados exactos dentro de la misma sala
    const cleanTitle = title.replace(/[(),%*"'\\]/g, ' ').replace(/\s+/g, ' ').trim();
    const { data: existingInRoom } = await adminDb
      .from('room_items')
      .select('*')
      .eq('room_id', membership.id)
      .eq('category', category)
      .ilike('title', cleanTitle)
      .limit(1);

    if (Array.isArray(existingInRoom) && existingInRoom.length > 0) {
      return res.status(200).json({
        ok: true,
        item: existingInRoom[0],
        duplicate: true,
      });
    }

    let catalogItem = null;
    if (shareToCatalog) {
      const { data: createdCatalog, error: catErr } = await adminDb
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
          created_by: auth.user.id,
        })
        .select('*')
        .single();

      if (!catErr) {
        catalogItem = createdCatalog;
      }
    }

    const { data: roomItem, error: itemErr } = await adminDb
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

    await adminDb.from('room_activity').insert({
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
    console.error('Error POST /api/items:', err);
    return res.status(500).json({ ok: false, error: 'CREATE_ITEM_FAILED' });
  }
}