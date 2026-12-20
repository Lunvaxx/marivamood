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
    const { data: prof } = await auth.supabase
      .from('profiles')
      .select('role')
      .eq('id', auth.user.id)
      .maybeSingle();

    if (prof?.role !== 'admin') {
      return sendJson(res, 403, { error: 'ADMIN_ONLY' });
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    let db = auth.supabase;

    if (serviceKey && supabaseUrl) {
      const { createClient } = await import('@supabase/supabase-js');
      db = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }

    const rawCover = cleanText(body.cover_url, 1500);
    const coverUrl = rawCover && isSafeHttpUrl(rawCover) ? rawCover : null;
    const catalogId = cleanText(body.catalog_id, 80);
    const title = cleanText(body.title, 200);
    const category = body.category === 'series' ? 'series' : 'movie';

    if (!catalogId && !title) {
      return sendJson(res, 400, { error: 'TITLE_OR_ID_REQUIRED' });
    }

    let existing = null;
    if (catalogId) {
      const { data } = await db
        .from('global_catalog')
        .select('*')
        .eq('id', catalogId)
        .maybeSingle();
      existing = data;
    }

    if (!existing && title) {
      const { data } = await db
        .from('global_catalog')
        .select('*')
        .ilike('title', title)
        .eq('category', category)
        .limit(1)
        .maybeSingle();
      existing = data;
    }

    if (existing) {
      const { data: updated, error: updErr } = await db
        .from('global_catalog')
        .update({
          cover_url: coverUrl,
          cover_type: coverUrl ? 'custom_admin' : null,
        })
        .eq('id', existing.id)
        .select('*')
        .single();

      if (updErr) {
        return sendJson(res, 500, {
          error: updErr.message || 'SET_COVER_FAILED',
        });
      }
      return sendJson(res, 200, { item: updated });
    }

    const payload = {
      source: cleanText(body.source, 40) || 'wikidata',
      external_id: cleanText(body.external_id, 120) || `custom_${Date.now()}`,
      category,
      title,
      original_title: cleanText(body.original_title, 200),
      year: Number.isFinite(Number(body.year)) ? Number(body.year) : null,
      duration_minutes: Number.isFinite(Number(body.duration_minutes))
        ? Number(body.duration_minutes)
        : null,
      seasons: Number.isFinite(Number(body.seasons)) ? Number(body.seasons) : null,
      synopsis: cleanText(body.synopsis, 2000),
      genres: Array.isArray(body.genres) ? body.genres.slice(0, 8) : [],
      cover_type: coverUrl ? 'custom_admin' : null,
      cover_url: coverUrl,
      created_by: auth.user.id,
    };

    const { data: inserted, error: insErr } = await db
      .from('global_catalog')
      .insert(payload)
      .select('*')
      .single();

    if (insErr) {
      return sendJson(res, 500, {
        error: insErr.message || 'SET_COVER_FAILED',
      });
    }
    return sendJson(res, 200, { item: inserted });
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