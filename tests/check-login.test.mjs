import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, randomBytes } from 'node:crypto';
import { checkLogin } from '../lib/server/checkLogin.mjs';

const key = randomBytes(32);

function setup(t, respond) {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };
  Object.assign(process.env, {
    LOGIN_URL: 'https://example.test/check-login',
    API_KEY: 'test-key',
    CIPHER_KEY: key.toString('base64'),
  });
  globalThis.fetch = async (url, options) => respond(url, options);
  t.after(() => {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
  });
}

test('sends the username and an encrypted password', async (t) => {
  let request;
  setup(t, (url, options) => {
    request = { url, ...options };
    return Response.json({ status: true });
  });

  assert.equal(await checkLogin('budi', 'rahasia é'), true);
  assert.equal(request.url, 'https://example.test/check-login');
  assert.equal(request.headers['x-api-key'], 'test-key');

  const { username, password } = JSON.parse(request.body);
  assert.equal(username, 'budi');
  const raw = Buffer.from(password, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  const payload = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
  assert.equal(payload.p, 'rahasia é');
  assert.ok(Math.abs(payload.t - Date.now() / 1000) < 5);
  assert.match(payload.n, /^[0-9a-f]{32}$/);
});

test('rejects credentials when status is false', async (t) => {
  setup(t, () => Response.json({ status: false }, { status: 401 }));
  assert.equal(await checkLogin('budi', 'salah'), false);
});

test('throws when the API gives no clear answer', async (t) => {
  setup(t, () => new Response('<html>error</html>', { status: 500 }));
  await assert.rejects(checkLogin('budi', 'x'), /unexpected response \(HTTP 500\)/);
});

test('throws when CIPHER_KEY is not 32 bytes', async (t) => {
  setup(t, () => Response.json({ status: true }));
  process.env.CIPHER_KEY = 'c2hvcnQ=';
  await assert.rejects(checkLogin('budi', 'x'), /CIPHER_KEY/);
});
