import {
  getServiceClient,
  isValidUuid,
  readJsonBody,
  requireUser,
  sanitizeText,
} from './_lib/supabase.js';

function cleanUsernameQuery(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24);
}

async function assertAdmin(auth, res) {
  const { data: profile, error } = await auth.supabase
    .from('profiles')
    .select('id, role')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (error) {
    res.status(500).json({ ok: false, error: 'ADMIN_CHECK_FAILED' });
    return false;
  }

  if (profile?.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'ADMIN_REQUIRED' });
    return false;
  }

  return true;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  const isAdmin = await assertAdmin(auth, res);
  if (!isAdmin) return;

  let adminDb;
  try {
    adminDb = getServiceClient();
  } catch {
    return res.status(500).json({ ok: false, error: 'SERVICE_ROLE_MISSING' });
  }

  if (req.method === 'GET') {
    const q = cleanUsernameQuery(req.query?.q || '');

    try {
      let usersQuery = adminDb
        .from('profiles')
        .select('id, username, display_name, avatar_url, role, is_pro, created_at')
        .order('is_pro', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(20);

      if (q) {
        usersQuery = usersQuery.ilike('username', `%${q}%`);
      }

      const [{ data: users, error: usersErr }, { data: rooms, error: roomsErr }] =
        await Promise.all([
          usersQuery,
          adminDb
            .from('rooms')
            .select('id, name, invite_code, is_pro, max_members, owner_id, created_at')
            .order('created_at', { ascending: false })
            .limit(20),
        ]);

      if (usersErr) throw usersErr;
      if (roomsErr) throw roomsErr;

      return res.status(200).json({
        ok: true,
        users: users || [],
        rooms: rooms || [],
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

      return res.status(200).json({
        ok: true,
        user: updated,
        message: nextPro
          ? `Premium activado para ${updated.username ? `@${updated.username}` : 'el usuario'}.`
          : `Premium desactivado para ${updated.username ? `@${updated.username}` : 'el usuario'}.`,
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
        message: sanitizeText(`Sala «${updatedRoom.name}» actualizada.`, 120),
      });
    }

    return res.status(400).json({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    console.error('Error POST /api/admin:', err);
    return res.status(500).json({ ok: false, error: 'ADMIN_ACTION_FAILED' });
  }
}