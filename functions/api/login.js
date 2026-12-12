import { DEFAULT_USERS } from '../../src/data/initialData.js';
import { getTursoClient, ensureTables } from '../_lib/turso.js';
import { createSessionToken, buildSessionCookie, jsonResponse } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => null);
    const username = String(body?.username || '').trim();
    const password = String(body?.password || '');

    if (!username || !password) {
      return jsonResponse({ success: false, message: 'Username dan password wajib diisi.' }, 400);
    }

    const client = getTursoClient(env);
    await ensureTables(client);

    const res = await client.execute({
      sql: 'SELECT id, username, password, name, role, branch FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1',
      args: [username],
    });

    let matchedUser = res.rows?.[0] || null;

    // Fallback to DEFAULT_USERS if users table in Turso has not been seeded yet
    if (!matchedUser) {
      const countRes = await client.execute('SELECT COUNT(*) AS cnt FROM users').catch(() => ({ rows: [{ cnt: 0 }] }));
      const totalUsers = Number(countRes.rows?.[0]?.cnt || 0);
      if (totalUsers === 0) {
        matchedUser = DEFAULT_USERS.find(
          (u) => u.username.toLowerCase() === username.toLowerCase()
        ) || null;
      }
    }

    if (!matchedUser || matchedUser.password !== password) {
      return jsonResponse({ success: false, message: 'Username atau password salah. Silakan coba lagi.' }, 401);
    }

    const safeUser = {
      id: matchedUser.id,
      username: matchedUser.username,
      name: matchedUser.name,
      role: matchedUser.role,
      branch: matchedUser.branch || 'ALL',
    };

    const token = await createSessionToken(safeUser, env);

    return jsonResponse(
      { success: true, user: safeUser },
      200,
      { 'Set-Cookie': buildSessionCookie(token, request) }
    );
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || 'Gagal memproses login.' }, 500);
  }
}

