import { getSessionUser, jsonResponse } from '../_lib/auth.js';
import { deleteRecords } from '../_lib/turso.js';

export async function onRequestPost({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return jsonResponse({ success: false, message: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' }, 401);
  }

  try {
    const body = await request.json().catch(() => null);
    const deletions = Array.isArray(body?.deletions) ? body.deletions : [];
    if (deletions.length === 0) {
      return jsonResponse({ success: false, message: 'Parameter deletions wajib diisi.' }, 400);
    }

    const canManageAdmin = user.role === 'owner' || user.role === 'developer';
    const result = await deleteRecords(env, deletions, canManageAdmin);
    return jsonResponse(result, 200);
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || 'Gagal menghapus data dari Turso.' }, 500);
  }
}

