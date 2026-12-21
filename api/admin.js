import {
  getSupabaseAdmin,
  isValidUuid,
  readJsonBody,
  requireAdmin,
  sanitizeText,
} from './_lib/supabase.js';

function cleanSearchTerm(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[(),%*"'\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 60);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  let adminDb;
  try {
    adminDb = getSupabaseAdmin();
  } catch {
    return res.status(500).json({ ok: false, error: 'SERVICE_ROLE_MISSING' });
  }

  if (req.method === 'GET') {
    const term = cleanSearchTerm(req.query?.q || '');

    if (!term) {
      return res.status(200).json({
        ok: true,
        users: [],
        rooms: [],
      });
    }

    try {
      const { data: users, error: usersErr } = await adminDb
        .from('profiles')
        .select('id, username, display_name, avatar_url, role, is_pro, created_at')
        .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
        .order('is_pro', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(25);

      if (usersErr) throw usersErr;

      const foundUsers = users || [];
      const matchedUserIds = foundUsers.map((u) => u.id);

      let memberRoomIds = [];
      if (matchedUserIds.length > 0) {
        const { data: memRows, error: memErr } = await adminDb
          .from('room_members')
          .select('room_id')
          .in('user_id', matchedUserIds);

        if (memErr) throw memErr;
        memberRoomIds = [...new Set((memRows || []).map((m) => m.room_id).filter(Boolean))];
      }

      const roomQueries = [
        adminDb
          .from('rooms')
          .select('id, name, invite_code, is_pro, max_members, owner_id, created_at')
          .or(`name.ilike.%${term}%,invite_code.ilike.%${term}%`)
          .order('created_at', { ascending: false })
          .limit(25),
      ];

      if (memberRoomIds.length > 0) {
        roomQueries.push(
          adminDb
            .from('rooms')
            .select('id, name, invite_code, is_pro, max_members, owner_id, created_at')
            .in('id', memberRoomIds)
            .order('created_at', { ascending: false })
        );
      }

      const roomResults = await Promise.all(roomQueries);
      for (const r of roomResults) {
        if (r.error) throw r.error;
      }

      const roomsById = new Map();
      for (const r of roomResults) {
        for (const room of r.data || []) {
          roomsById.set(room.id, room);
        }
      }

      return res.status(200).json({
        ok: true,
        users: foundUsers,
        rooms: Array.from(roomsById.values()),
      });
    } catch (err) {
      console.error('Error GET /api/admin:', err);
      return res.status(500).json({ ok: false, error: 'ADMIN_FETCH_FAILED' });
    }
  }

  const body = readJsonBody(req);
  if (!body) {
    return res.status(400).json({ ok: false, error: 'INVALID_JSON' });
  }

  const action = String(body.action || '').trim();

  try {
    if (action === 'set_user_pro') {
      const targetUserId = body.user_id;
      if (!isValidUuid(targetUserId)) {
        return res.status(400).json({ ok: false, error: 'INVALID_USER_ID' });
      }
      const nextPro = body.is_pro === true;

      const { data: updated, error } = await adminDb
        .from('profiles')
        .update({ is_pro: nextPro })
        .eq('id', targetUserId)
        .select('id, username, display_name, avatar_url, role, is_pro')
        .single();

      if (error) throw error;

      const [{ data: memRows }, { data: ownedRows }] = await Promise.all([
        adminDb.from('room_members').select('room_id').eq('user_id', targetUserId),
        adminDb.from('rooms').select('id').eq('owner_id', targetUserId),
      ]);

      const affectedRoomIds = [
        ...new Set([
          ...(memRows || []).map((m) => m.room_id),
          ...(ownedRows || []).map((r) => r.id),
        ]),
      ];

      if (affectedRoomIds.length > 0) {
        if (nextPro) {
          const { error: roomUpdErr } = await adminDb
            .from('rooms')
            .update({ is_pro: true, max_members: 10 })
            .in('id', affectedRoomIds);

          if (roomUpdErr) throw roomUpdErr;
        } else {
          for (const rId of affectedRoomIds) {
            const { data: roomMembers } = await adminDb
              .from('room_members')
              .select('user_id')
              .eq('room_id', rId);

            const memberIds = (roomMembers || []).map((m) => m.user_id);
            let anotherProExists = false;

            if (memberIds.length > 0) {
              const { data: proMembers } = await adminDb
                .from('profiles')
                .select('id')
                .in('id', memberIds)
                .eq('is_pro', true);

              anotherProExists = (proMembers || []).length > 0;
            }

            if (!anotherProExists) {
              await adminDb
                .from('rooms')
                .update({ is_pro: false, max_members: 2 })
                .eq('id', rId);
            }
          }
        }
      }

      const label = updated.username
        ? `@${updated.username}`
        : updated.display_name || 'el usuario';
      return res.status(200).json({
        ok: true,
        user: updated,
        message: nextPro
          ? `Premium activado para ${label} y sus salas.`
          : `Premium desactivado para ${label}.`,
      });
    }

    if (action === 'update_room') {
      const roomId = body.room_id;
      if (!isValidUuid(roomId)) {
        return res.status(400).json({ ok: false, error: 'INVALID_ROOM_ID' });
      }

      const patch = {};
      if (typeof body.is_pro === 'boolean') {
        patch.is_pro = body.is_pro;
        patch.max_members = body.is_pro ? 10 : 2;
      }
      if (body.max_members !== undefined) {
        const max = Number(body.max_members);
        if (!Number.isInteger(max) || max < 2 || max > 20) {
          return res.status(400).json({ ok: false, error: 'INVALID_MAX_MEMBERS' });
        }
        patch.max_members = max;
      }

      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ ok: false, error: 'NOTHING_TO_UPDATE' });
      }

      const { data: updatedRoom, error } = await adminDb
        .from('rooms')
        .update(patch)
        .eq('id', roomId)
        .select('id, name, invite_code, is_pro, max_members, owner_id')
        .single();

      if (error) throw error;

      return res.status(200).json({
        ok: true,
        room: updatedRoom,
        message: sanitizeText(
          `Sala «${updatedRoom.name}» actualizada a ${updatedRoom.is_pro ? 'Pro' : 'Gratis'}.`,
          120
        ),
      });
    }

    if (action === 'delete_room') {
      const roomId = body.room_id;
      if (!isValidUuid(roomId)) {
        return res.status(400).json({ ok: false, error: 'INVALID_ROOM_ID' });
      }

      await adminDb.from('list_items').delete().eq('room_id', roomId);
      await adminDb.from('lists').delete().eq('room_id', roomId);
      await adminDb.from('item_reviews').delete().eq('room_id', roomId);
      await adminDb.from('room_items').delete().eq('room_id', roomId);
      await adminDb.from('room_members').delete().eq('room_id', roomId);

      const { error: delErr } = await adminDb.from('rooms').delete().eq('id', roomId);
      if (delErr) throw delErr;

      return res.status(200).json({
        ok: true,
        message: 'Sala eliminada correctamente.',
      });
    }

    return res.status(400).json({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    console.error('Error POST /api/admin:', err);
    return res.status(500).json({ ok: false, error: 'ADMIN_ACTION_FAILED' });
  }
}