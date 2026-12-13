import { getSessionUser, jsonResponse } from '../_lib/auth.js';
import { fetchAllData, fetchDataGroup } from '../_lib/turso.js';

export async function onRequestGet({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return jsonResponse({ success: false, message: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' }, 401);
  }

  try {
    const url = new URL(request.url);
    const group = String(url.searchParams.get('group') || '').trim();
    if (group) {
      const offset = url.searchParams.get('offset') || '0';
      const limit = url.searchParams.get('limit') || '600';
      const result = await fetchDataGroup(env, group, offset, limit);
      return jsonResponse(result, 200);
    }

    const result = await fetchAllData(env);
    return jsonResponse(result, 200);
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || 'Gagal mengambil data dari Turso.' }, 500);
  }
}

