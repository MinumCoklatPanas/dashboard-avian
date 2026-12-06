import test from 'node:test';
import assert from 'node:assert/strict';
import { backorderDateForPeriod, jakartaBackorderToday } from '../lib/data/backorderPeriods.mjs';
import { fetchBackOrderData } from '../lib/server/backorder.js';

test('chooses today for the current month and the last day for previous months', () => {
  const today = '2026-12-04';
  assert.equal(backorderDateForPeriod('2026-12', today), today);
  assert.equal(backorderDateForPeriod('2026-01', today), '2026-01-31');
  assert.equal(backorderDateForPeriod('2024-02', today), '2024-02-29');
  assert.equal(backorderDateForPeriod('2025-02', today), '2025-02-28');
  assert.equal(backorderDateForPeriod('2026-04', today), '2026-04-30');
  for (const period of ['2027-01', '2026-13', '2026-1', '0000-01', '']) {
    assert.throws(() => backorderDateForPeriod(period, today), RangeError);
  }
});

test('passes the chosen date to date-sensitive endpoints and isolates cached periods', async () => {
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.BASE_URL;
  const originalKey = process.env.API_KEY;
  const calls = [];
  process.env.BASE_URL = 'https://example.test';
  process.env.API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    calls.push({ endpoint: new URL(url).pathname, body: JSON.parse(options.body) });
    return { ok: true, json: async () => [] };
  };

  try {
    const first = await fetchBackOrderData('wotan', '2024-01');
    const second = await fetchBackOrderData('wotan', '2024-02');
    assert.equal(first.date, '2024-01-31');
    assert.equal(second.date, '2024-02-29');
    for (const endpoint of ['/back-order', '/get-running-machine', '/average-production']) {
      assert.deepEqual(calls.filter((call) => call.endpoint === endpoint).map((call) => call.body.tanggal), ['2024-01-31', '2024-02-29']);
    }
    assert.equal(calls.filter((call) => call.endpoint === '/get-recommended-production').length, 1);
    const today = jakartaBackorderToday();
    const current = await fetchBackOrderData('cirebon', today.slice(0, 7));
    assert.equal(current.date, today);
    assert.equal(calls.find((call) => call.endpoint === '/get-running-machine' && call.body.lokasi === 'IPC').body.tanggal, today);
    await assert.rejects(fetchBackOrderData('wotan', '9999-12'), RangeError);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.BASE_URL; else process.env.BASE_URL = originalBase;
    if (originalKey === undefined) delete process.env.API_KEY; else process.env.API_KEY = originalKey;
  }
});