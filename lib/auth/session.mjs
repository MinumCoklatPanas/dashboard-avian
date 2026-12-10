// Uses Web Crypto only, because the middleware runs on the Edge runtime.
export const AUTH_COOKIE_NAME = 'auth_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const encoder = new TextEncoder();

function toBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function importKey(secret, usage) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);
}

export async function createSessionToken({ username, isAdmin, permissions }) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not configured');

  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = toBase64Url(encoder.encode(JSON.stringify({ username, isAdmin, permissions, exp })));
  const signature = await crypto.subtle.sign('HMAC', await importKey(secret, 'sign'), encoder.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(token) {
  const secret = process.env.AUTH_SECRET;
  const [payload, signature, extra] = String(token || '').split('.');
  if (!secret || !payload || !signature || extra !== undefined) return null;

  try {
    const key = await importKey(secret, 'verify');
    const valid = await crypto.subtle.verify('HMAC', key, fromBase64Url(signature), encoder.encode(payload));
    if (!valid) return null;

    const { username, isAdmin, permissions, exp } = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (exp <= Date.now() / 1000) return null;
    return { username, isAdmin, permissions };
  } catch {
    return null;
  }
}
