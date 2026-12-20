import {
  ALL_CATEGORIES,
  FREE_CATEGORIES,
  getRoomMembership,
  isSafeHttpUrl,
  isValidUuid,
  readJsonBody,
  requireAdmin,
  requireUser,
  sanitizeText,
} from './_lib/supabase.js';
import { resolveFromWikidata, resolveFromWikipedia } from './_lib/wikimedia.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const body = readJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'INVALID_JSON' });
  }

  // Acción exclusiva de administrador: establecer o cambiar la portada de un título del catálogo
  if (body.action === 'set_cover') {
    const adminAuth = await requireAdmin(req, res);
    if (!adminAuth) return;

    const rawCover = sanitizeText(String(body.cover_url || ''), 700);
    if (rawCover && !isSafeHttpUrl(rawCover)) {
      return res.status(400).json({ ok: false, error: 'INVALID_IMAGE_URL' });
    }

    const catalogId = isValidUuid(body.catalog_id) ? body.catalog_id.trim() : null;
    const source = body.source === 'wikipedia' ? 'wikipedia' : body.source === 'community' ? 'community' : 'wikidata';
    const externalId = sanitizeText(String(body.external_id || ''), 160) || null;
    const title = sanitizeText(String(body.title || ''), 160);
    const originalTitle = sanitizeText(String(body.original_title || ''), 160) || null;
    const category = body.category === 'series' ? 'series' : 'movie';
    const synopsis = sanitizeText(String(body.synopsis || ''), 700) || null;
    const year = Number.isInteger(Number(body.year)) ? Number(body.year) : null;
    const durationMinutes = Number.isInteger(Number(body.duration_minutes))
      ? Number(body.duration_minutes)
      : null;
    const seasons = Number.isInteger(Number(body.seasons)) ? Number(body.seasons) : null;
    const genres = Array.isArray(body.genres)
      ? body.genres.map((g) => sanitizeText(String(g), 40)).filter(Boolean).slice(0, 6)
      : [];

    try {
      let existing = null;

      if (catalogId) {
        const { data } = await adminAuth.supabase
          .from('global_catalog')
          .select('*')
          .eq('id', catalogId)
          .maybeSingle();
        existing = data;
      } else if (externalId) {
        const { data } = await adminAuth.supabase
          .from('global_catalog')
          .select('*')
          .eq('source', source)
          .eq('external_id', externalId)
          .maybeSingle();
        existing = data;
      }

      if (existing) {
        const { data: updated, error } = await adminAuth.supabase
          .from('global_catalog')
          .update({
            cover_url: rawCover || null,
            cover_type: rawCover ? 'custom' : 'generated',
          })
          .eq('id', existing.id)
          .select('*')
          .single();

        if (error) throw error;
        return res.status(200).json({ ok: true, item: updated });
      }

      if (!title) {
        return res.status(400).json({ ok: false, error: 'MISSING_TITLE' });
      }

      const { data: inserted, error: insertErr } = await adminAuth.supabase
        .from('global_catalog')
        .insert({
          source: externalId ? source : 'community',
          external_id: externalId,
          category,
          title,
          original_title: originalTitle,
          year,
          duration_minutes: durationMinutes,
          seasons,
          synopsis,
          genres,
          tags: [],
          cover_type: rawCover ? 'custom' : 'generated',
          cover_url: rawCover || null,
          created_by: adminAuth.user.id,
        })
        .select('*')
        .single();

      if (insertErr) throw insertErr;
      return res.status(200).json({ ok: true, item: inserted });
    } catch (err) {
      console.error('Error guardando portada admin en /api/resolve:', err);
      return res.status(500).json({ ok: false, error: 'SET_COVER_FAILED' });
    }
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const source = body.source === 'wikipedia' ? 'wikipedia' : 'wikidata';
  const externalId = sanitizeText(body.external_id, 160);
  const preferredCategory = ALL_CATEGORIES.has(body.category) ? body.category : null;
  const roomId = body.room_id || null;
  const addToRoom = body.add_to_room === true;

  if (!externalId) {
    return res.status(400).json({ ok: false, error: 'MISSING_EXTERNAL_ID' });
  }

  try {
    let membership = null;
    if (roomId) {
      membership = await getRoomMembership(auth.supabase, roomId, auth.user.id);
      if (!membership) {
        return res.status(403).json({ ok: false, error: 'NOT_ROOM_MEMBER' });
      }
    }

    let { data: catalogItem } = await auth.supabase
      .from('global_catalog')
      .select('*')
      .eq('source', source)
      .eq('external_id', externalId)
      .maybeSingle();

    let cached = Boolean(catalogItem);

    if (!catalogItem) {
      const resolved =
        source === 'wikidata'
          ? await resolveFromWikidata(externalId, preferredCategory)
          : await resolveFromWikipedia(externalId, preferredCategory);

      const { data: existingAfterResolve } = await auth.supabase
        .from('global_catalog')
        .select('*')
        .eq('source', resolved.source)
        .eq('external_id', resolved.external_id)
        .maybeSingle();

      if (existingAfterResolve) {
        catalogItem = existingAfterResolve;
        cached = true;
      } else {
        const { data: inserted, error: insertError } = await auth.supabase
          .from('global_catalog')
          .insert({ ...resolved, created_by: auth.user.id })
          .select('*')
          .single();

        if (insertError) throw insertError;
        catalogItem = inserted;
      }
    }

    let roomItem = null;
    if (addToRoom) {
      if (!membership) {
        return res.status(400).json({ ok: false, error: 'ROOM_ID_REQUIRED' });
      }

      const finalCategory = catalogItem.category;
      if (!FREE_CATEGORIES.has(finalCategory) && !membership.is_pro) {
        return res.status(403).json({
          ok: false,
          error: 'PRO_REQUIRED',
          category: finalCategory,
        });
      }

      const { data: added, error: roomErr } = await auth.supabase
        .from('room_items')
        .insert({
          room_id: membership.id,
          catalog_id: catalogItem.id,
          category: finalCategory,
          title: catalogItem.title,
          year: catalogItem.year,
          duration_minutes: catalogItem.duration_minutes,
          synopsis: catalogItem.synopsis,
          added_by: auth.user.id,
        })
        .select('*')
        .single();

      if (roomErr) throw roomErr;
      roomItem = added;

      await auth.supabase.from('room_activity').insert({
        room_id: membership.id,
        user_id: auth.user.id,
        room_item_id: added.id,
        action: 'item_added',
        category: finalCategory,
        payload: { title: catalogItem.title, source: catalogItem.source },
      });
    }

    return res.status(200).json({
      ok: true,
      cached,
      item: catalogItem,
      room_item: roomItem,
    });
  } catch (err) {
    if (err.status === 400 || err.status === 404 || err.status === 429) {
      return res.status(err.status).json({ ok: false, error: err.message });
    }
    console.error('Error en /api/resolve:', err);
    return res.status(500).json({ ok: false, error: 'RESOLVE_FAILED' });
  }
}