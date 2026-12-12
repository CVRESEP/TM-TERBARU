import { getSessionUser, jsonResponse } from '../_lib/auth.js';
import { fetchAllData } from '../_lib/turso.js';

export async function onRequestGet({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return jsonResponse({ success: false, message: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' }, 401);
  }

  try {
    const result = await fetchAllData(env);
    return jsonResponse(result, 200);
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || 'Gagal mengambil data dari Turso.' }, 500);
  }
}

