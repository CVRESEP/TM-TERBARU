import { buildClearSessionCookie, jsonResponse } from '../_lib/auth.js';

export async function onRequestPost({ request }) {
  return jsonResponse(
    { success: true },
    200,
    { 'Set-Cookie': buildClearSessionCookie(request) }
  );
}

