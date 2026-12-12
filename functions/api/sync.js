import { getSessionUser, jsonResponse } from '../_lib/auth.js';
import { syncData } from '../_lib/turso.js';

export async function onRequestPost({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return jsonResponse({ success: false, message: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' }, 401);
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ success: false, message: 'Payload sync tidak valid.' }, 400);
    }

    const canManageAdmin = user.role === 'owner' || user.role === 'developer';
    const result = await syncData(env, body.fullData || {}, body.changedTables || null, canManageAdmin);
    return jsonResponse(result, 200);
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || 'Gagal menyinkronkan data ke Turso.' }, 500);
  }
}

