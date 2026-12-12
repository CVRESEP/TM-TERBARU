import { getSessionUser, jsonResponse } from '../_lib/auth.js';
import { syncPartial } from '../_lib/turso.js';

export async function onRequestPost({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return jsonResponse({ success: false, message: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' }, 401);
  }

  try {
    const body = await request.json().catch(() => null);
    const { tableName, items, mode } = body || {};
    if (!tableName || !Array.isArray(items)) {
      return jsonResponse({ success: false, message: 'Parameter tableName dan items wajib diisi.' }, 400);
    }

    const result = await syncPartial(env, tableName, items, mode || 'append');
    return jsonResponse(result, 200);
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || 'Gagal melakukan partial sync ke Turso.' }, 500);
  }
}

