import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { GET } from '../app/api/power-logo/route.js';

test('the public POWER logo is the original PNG', async () => {
  const logo = await readFile(new URL('../public/power-logo.png', import.meta.url));
  assert.equal(createHash('sha256').update(logo).digest('hex'), '2f9db1707740e85e5dfe875a6967f57aeaf3247a8971820e754068201261f96f');
});

test('the old logo API redirects to the public asset', () => {
  const response = GET(new Request('https://example.test/api/power-logo'));
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('location'), 'https://example.test/power-logo.png');
});