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

test('uses monthly backorders for historical periods and daily backorders for the current month', async () => {
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.BASE_URL;
  const originalKey = process.env.API_KEY;
  const calls = [];
  process.env.BASE_URL = 'https://example.test';
  process.env.API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    const endpoint = new URL(url).pathname;
    const body = JSON.parse(options.body);
    calls.push({ endpoint, body });
    const rows = endpoint === '/back-order-by-month' || endpoint === '/back-order'
      ? [{ Branch: body.lokasi, ItemNo: 'SKU1', ItemDesc: 'Test', ProdFam: 'Pipa', BackOrder: 5 }]
      : [];
    return { ok: true, json: async () => rows };
  };

  try {
    const first = await fetchBackOrderData('wotan', '2024-01');
    const second = await fetchBackOrderData('wotan', '2024-02');
    assert.equal(first.date, '2024-01-31');
    assert.equal(second.date, '2024-02-29');
    assert.equal(first.items[0].boTon, 5);
    assert.deepEqual(calls.filter((call) => call.endpoint === '/back-order-by-month').map((call) => call.body), [
      { tahun: 2024, bulan: 1, lokasi: 'IPW' },
      { tahun: 2024, bulan: 2, lokasi: 'IPW' },
    ]);
    for (const endpoint of ['/get-running-machine', '/average-production']) {
      assert.deepEqual(calls.filter((call) => call.endpoint === endpoint).map((call) => call.body.tanggal), ['2024-01-31', '2024-02-29']);
    }
    assert.equal(calls.filter((call) => call.endpoint === '/get-recommended-production').length, 1);
    const allPlants = await fetchBackOrderData('all', '2024-01');
    assert.deepEqual(allPlants.items.map((item) => item.plant), ['IPW', 'IPC']);
    assert.deepEqual(calls.filter((call) => call.endpoint === '/back-order-by-month').map((call) => call.body), [
      { tahun: 2024, bulan: 1, lokasi: 'IPW' },
      { tahun: 2024, bulan: 2, lokasi: 'IPW' },
      { tahun: 2024, bulan: 1, lokasi: 'IPC' },
    ]);
    const today = jakartaBackorderToday();
    const current = await fetchBackOrderData('cirebon', today.slice(0, 7));
    assert.equal(current.date, today);
    assert.equal(current.items[0].boTon, 5);
    assert.deepEqual(calls.filter((call) => call.endpoint === '/back-order').map((call) => call.body), [{ lokasi: 'IPC', tanggal: today }]);
    assert.ok(calls.some((call) => call.endpoint === '/get-running-machine' && call.body.lokasi === 'IPC' && call.body.tanggal === today));
    const beforeInvalid = calls.length;
    await assert.rejects(fetchBackOrderData('wotan', '9999-12'), RangeError);
    assert.equal(calls.length, beforeInvalid);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.BASE_URL; else process.env.BASE_URL = originalBase;
    if (originalKey === undefined) delete process.env.API_KEY; else process.env.API_KEY = originalKey;
  }
});