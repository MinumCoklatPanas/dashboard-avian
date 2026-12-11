import { createCipheriv, randomBytes } from 'node:crypto';

const TIMEOUT_MS = 20000;

// Wire format expected by the login API: base64(iv[12] + tag[16] + ciphertext).
// The timestamp and nonce make every payload unique.
export function encryptPassword(password, cipherKey) {
  const key = Buffer.from(cipherKey, 'base64');
  if (key.length !== 32) throw new Error('CIPHER_KEY must be 32 bytes encoded as base64');

  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const payload = JSON.stringify({
    p: password,
    t: Math.floor(Date.now() / 1000),
    n: randomBytes(16).toString('hex'),
  });
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

// Returns whether the login API accepts the credentials. Throws if it gives no clear answer.
export async function checkLogin(username, password) {
  const { LOGIN_URL, API_KEY, CIPHER_KEY } = process.env;
  if (!LOGIN_URL || !API_KEY || !CIPHER_KEY) {
    throw new Error('LOGIN_URL, API_KEY or CIPHER_KEY is not configured on server environment');
  }

  const response = await fetch(LOGIN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'x-api-key': API_KEY,
    },
    body: JSON.stringify({ username, password: encryptPassword(password, CIPHER_KEY) }),
    cache: 'no-store',
    // Never forward the API key and credentials to another address.
    redirect: 'error',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const body = await response.json().catch(() => null);
  if (typeof body?.status !== 'boolean') {
    throw new Error(`Login API returned an unexpected response (HTTP ${response.status})`);
  }
  return response.ok && body.status;
}
