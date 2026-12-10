import { NextResponse } from 'next/server';
import { canAccess } from '../auth/permissions.mjs';
import { AUTH_COOKIE_NAME, verifySessionToken } from '../auth/session.mjs';
import { getUser } from './users.mjs';

function deny(status, message) {
  return NextResponse.json({ message, error: message }, { status });
}

function getSession(request) {
  return verifySessionToken(request.cookies.get(AUTH_COOKIE_NAME)?.value);
}

// Both helpers return an error response to send back, or null when access is allowed.
export async function requireAccess(request, submenu, factory) {
  const session = await getSession(request);
  if (!session) return deny(401, 'Silakan login terlebih dahulu.');
  if (!canAccess(session, submenu, factory)) return deny(403, 'Anda tidak memiliki akses ke data ini.');
  return null;
}

// Checks the database rather than the cookie, so a removed admin cannot restore their own access.
export async function requireAdmin(request) {
  const session = await getSession(request);
  if (!session) return deny(401, 'Silakan login terlebih dahulu.');
  if (!getUser(session.username)?.isAdmin) return deny(403, 'Hanya admin yang dapat mengelola user.');
  return null;
}
