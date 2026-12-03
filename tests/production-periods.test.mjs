import test from 'node:test';
import assert from 'node:assert/strict';
import { formatProductionDate, previousDay, productionMonths, productionWeeks, productionYears } from '../lib/data/productionPeriods.js';
import { fetchMonthlyProduction, fetchWeeklyProduction, fetchYearlyProduction } from '../lib/server/hasilProduksiDaily.js';

test('date picker options respect year and week boundaries', () => {
  assert.equal(previousDay('2026-01-01'), '2025-12-31');
  assert.equal(formatProductionDate('2026-02-03'), '3 Feb 2026');
  const weeks = productionWeeks('2026-01-01');
  assert.equal(weeks[0].value, '2025-12-29');
  assert.match(weeks[0].label, /^W1 : 29 Des 2025 - 1 Jan 2026$/);
  assert.equal(productionMonths('2026', '2026-03-01').length, 3);
  assert.equal(productionMonths('2025', '2026-03-01').length, 12);
  assert.deepEqual(productionYears('2026-03-01'), ['2026', '2025', '2024', '2023']);
});

test('historical selections use matching backend ranges and reject invalid values', async () => {
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.BASE_URL;
  const originalKey = process.env.API_KEY;
  const requests = [];
  process.env.BASE_URL = 'https://example.test';
  process.env.API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return { ok: true, json: async () => [] };
  };

  try {
    const monthly = await fetchMonthlyProduction('wotan', { month: '2024-02' });
    assert.equal(monthly.tanggal_awal, '2024-02-01');
    assert.equal(monthly.tanggal_akhir, '2024-02-29');
    assert.equal(monthly.lineData.pipa.columns.length, 29);
    assert.ok(requests.some(({ url, body }) => url.endsWith('/daily-production') && body.tanggal_akhir === '2024-02-29'));
    assert.ok(requests.some(({ url, body }) => url.endsWith('/monthly-production') && body.tahun === 2024 && body.bulan_awal === 2));

    requests.length = 0;
    const weekly = await fetchWeeklyProduction('wotan', { week: '2024-12-30' });
    assert.equal(weekly.tanggal_akhir, '2025-01-05');
    assert.equal(weekly.lineData.pipa.columns.length, 7);
    assert.equal(requests[0].body.tanggal_awal, '2024-12-30');
    assert.equal(requests[0].body.tanggal_akhir, '2025-01-05');

    requests.length = 0;
    const yearly = await fetchYearlyProduction('wotan', { year: '2024' });
    assert.equal(yearly.lineData.pipa.columns.length, 12);
    assert.equal(requests[0].body.tahun, 2024);
    assert.equal(requests[0].body.bulan_akhir, 12);

    await assert.rejects(fetchWeeklyProduction('all', { week: '2024-02-30' }), RangeError);
    await assert.rejects(fetchWeeklyProduction('all', { week: '2024-02-27' }), RangeError);
    await assert.rejects(fetchMonthlyProduction('all', { month: '2024-13' }), RangeError);
    await assert.rejects(fetchMonthlyProduction('all', { month: '2999-01' }), RangeError);
    await assert.rejects(fetchYearlyProduction('all', { year: '2999' }), RangeError);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.BASE_URL; else process.env.BASE_URL = originalBase;
    if (originalKey === undefined) delete process.env.API_KEY; else process.env.API_KEY = originalKey;
  }
});
