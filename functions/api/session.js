import { getSessionUser, jsonResponse } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return jsonResponse({ authenticated: false, user: null }, 401);
  }
  return jsonResponse({ authenticated: true, user }, 200);
}

