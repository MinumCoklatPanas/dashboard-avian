import test from 'node:test';
import assert from 'node:assert/strict';
import { formatProductionDate, previousDay, productionMonths, productionWeeks, productionYears } from '../lib/data/productionPeriods.js';
import { fetchAnnualComparison, fetchMonthlyProduction, fetchWeeklyProduction, fetchYearlyProduction } from '../lib/server/hasilProduksiDaily.js';

test('date picker options respect year and week boundaries', () => {
  assert.equal(previousDay('2026-01-01'), '2025-12-31');
  assert.equal(formatProductionDate('2026-02-03'), '3 Feb 2026');
  const weeks = productionWeeks('2026-01-01');
  assert.equal(weeks[0].value, '2026-01-01');
  assert.match(weeks[0].label, /^W1 : 1 Jan 2026 - 1 Jan 2026$/);
  assert.equal(weeks[1].value, '2025-12-29');
  assert.match(weeks[1].label, /^W1 : 29 Des 2025 - 31 Des 2025$/);
  assert.equal(productionMonths('2026', '2026-03-01').length, 3);
  assert.equal(productionMonths('2025', '2026-03-01').length, 12);
  assert.deepEqual(productionYears('2026-03-01'), ['2026', '2025', '2024', '2023']);
});

test('weekly and monthly production stop at yesterday in Jakarta', async () => {
  const RealDate = globalThis.Date;
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.BASE_URL;
  const originalKey = process.env.API_KEY;
  const requests = [];
  let today;
  let yesterday;
  process.env.BASE_URL = 'https://example.test';
  process.env.API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    requests.push({ url, body });
    return { ok: true, json: async () => [
      { 'Posting Date': yesterday, 'Group Product': body.kategori, 'Product Family': 'A', ProdPlan: 10, ProdActual: 5 },
      { 'Posting Date': today, 'Group Product': body.kategori, 'Product Family': 'A', ProdPlan: 100, ProdActual: 50 },
    ] };
  };

  try {
    const scenarios = [
      { instant: '2026-12-05T18:00:00Z', today: '2026-12-06', yesterday: '2026-12-05', week: '2026-12-01', month: '2026-12', fullMonth: false },
      { instant: '2026-11-30T18:00:00Z', today: '2026-12-01', yesterday: '2026-11-30', week: '2026-11-30', month: '2026-11', fullMonth: true },
      { instant: '2025-12-31T18:00:00Z', today: '2026-01-01', yesterday: '2025-12-31', week: '2025-12-29', month: '2025-12', fullMonth: true },
      { instant: '2026-03-01T18:00:00Z', today: '2026-03-02', yesterday: '2026-03-01', week: '2026-03-01', month: '2026-03', fullMonth: false },
    ];
    for (const scenario of scenarios) {
      globalThis.Date = class extends RealDate {
        constructor(...args) { super(...(args.length ? args : [scenario.instant])); }
      };
      ({ today, yesterday } = scenario);
      const options = productionWeeks(previousDay(today));
      assert.equal(options[0].value, scenario.week);
      assert.ok(options[0].label.endsWith(formatProductionDate(yesterday)));
      if (today === '2026-12-06') {
        assert.match(options[0].label, /1 Des 2026 - 5 Des 2026$/);
        assert.match(options[1].label, /30 Nov 2026 - 30 Nov 2026$/);
      }
      assert.equal(productionMonths(scenario.month.slice(0, 4), yesterday).at(-1).value, scenario.month.slice(5));
      assert.equal(productionYears(yesterday)[0], scenario.month.slice(0, 4));

      requests.length = 0;
      const weekly = await fetchWeeklyProduction('wotan');
      assert.equal(weekly.tanggal_awal, scenario.week);
      assert.equal(weekly.tanggal_akhir, yesterday);
      assert.equal(weekly.lineData.pipa.columns[0].key, yesterday);
      assert.equal(weekly.metrics.kpi.actual, '10 Ton');
      assert.ok(requests.every(({ body }) => body.tanggal_akhir === yesterday));
      const selectedWeekly = await fetchWeeklyProduction('wotan', { week: scenario.week });
      assert.equal(selectedWeekly.tanggal_akhir, yesterday);

      requests.length = 0;
      const monthly = await fetchMonthlyProduction('wotan');
      assert.equal(monthly.tanggal_awal, `${scenario.month}-01`);
      assert.equal(monthly.tanggal_akhir, yesterday);
      assert.equal(monthly.lineData.pipa.columns[0].key, yesterday);
      assert.ok(requests.filter(({ url }) => url.endsWith('/daily-production')).every(({ body }) => body.tanggal_akhir === yesterday));
      assert.equal(requests.some(({ url }) => url.endsWith('/monthly-production')), scenario.fullMonth);
      if (!scenario.fullMonth) assert.equal(monthly.metrics.kpi.actual, '10 Ton');
      const selectedMonthly = await fetchMonthlyProduction('wotan', { month: scenario.month });
      assert.equal(selectedMonthly.tanggal_akhir, yesterday);
      if (today.slice(0, 7) !== scenario.month) {
        await assert.rejects(fetchMonthlyProduction('wotan', { month: today.slice(0, 7) }), RangeError);
      }
      if (today.endsWith('-01') || today === '2026-03-02') {
        await assert.rejects(fetchWeeklyProduction('wotan', { week: today }), RangeError);
      }
    }
  } finally {
    globalThis.Date = RealDate;
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.BASE_URL; else process.env.BASE_URL = originalBase;
    if (originalKey === undefined) delete process.env.API_KEY; else process.env.API_KEY = originalKey;
  }
});

test('annual comparison includes January and an unfinished December in both years', async () => {
  const RealDate = globalThis.Date;
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.BASE_URL;
  const originalKey = process.env.API_KEY;
  process.env.BASE_URL = 'https://example.test';
  process.env.API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    const rows = Array.from({ length: 12 }, (_, index) => ({
      'Group Product': body.kategori,
      'Product Family': 'A',
      yrs: body.tahun,
      mth: index + 1,
      ProdPlan: 20,
      ProdActual: body.tahun === 2026 ? 10 : 5,
    }));
    return { ok: true, json: async () => rows };
  };

  try {
    for (const [instant, expectedMonth] of [['2026-01-03T00:00:00Z', 1], ['2026-12-04T00:00:00Z', 12]]) {
      globalThis.Date = class extends RealDate {
        constructor(...args) { super(...(args.length ? args : [instant])); }
      };
      const comparison = await fetchAnnualComparison('wotan', { year: '2026' });
      assert.equal(comparison.comparisonMonth, expectedMonth);
      assert.equal(comparison.categories[0].current.actual, expectedMonth * 10);
      assert.equal(comparison.categories[0].previous.actual, expectedMonth * 5);
      assert.equal(comparison.categories[0].current.monthsExpected, expectedMonth);
      assert.equal(comparison.categories[0].previous.monthsExpected, expectedMonth);
    }
  } finally {
    globalThis.Date = RealDate;
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.BASE_URL; else process.env.BASE_URL = originalBase;
    if (originalKey === undefined) delete process.env.API_KEY; else process.env.API_KEY = originalKey;
  }
});

test('annual comparison aggregates real monthly values and preserves missing data', async () => {
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.BASE_URL;
  const originalKey = process.env.API_KEY;
  const requests = [];
  process.env.BASE_URL = 'https://example.test';
  process.env.API_KEY = 'test-key';
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    const months = body.kategori === 'PIPA' ? 12 : 1;
    const rows = Array.from({ length: months }, (_, index) => ({
      'Group Product': body.kategori,
      'Product Family': 'A',
      yrs: body.tahun,
      mth: index + 1,
      ProdPlan: 20,
      ProdActual: body.tahun === 2023 ? 0 : 10,
    }));
    return { ok: true, json: async () => rows };
  };

  try {
    const comparison = await fetchAnnualComparison('wotan', { year: '2024' });
    assert.equal(comparison.previousYear, 2023);
    assert.deepEqual(comparison.categories.map((row) => row.key), ['pipa', 'fitting']);
    assert.ok(requests.some((body) => body.tahun === 2024 && body.bulan_akhir === 12));
    assert.ok(requests.some((body) => body.tahun === 2023 && body.bulan_akhir === 12));
    const [pipa, fitting] = comparison.categories;
    assert.equal(pipa.currentAnnual.actual, 120);
    assert.equal(pipa.previousAnnual.actual, 0);
    assert.equal(pipa.currentAnnual.monthsAvailable, 12);
    assert.equal(fitting.currentAnnual.monthsAvailable, 1);
    assert.equal(fitting.currentAnnual.monthsExpected, 12);
    assert.equal(pipa.current?.actual ?? 0, comparison.comparisonMonth * 10);
    assert.equal(pipa.previous?.actual ?? 0, 0);
    const currentMonth = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', month: '2-digit' }).format(new Date()));
    assert.equal(comparison.comparisonMonth, currentMonth);
    assert.equal(pipa.current.monthsExpected, currentMonth);
    assert.equal(pipa.previous.monthsExpected, currentMonth);
    await assert.rejects(fetchAnnualComparison('wotan', { year: '2999' }), RangeError);

    requests.length = 0;
    const oldest = await fetchAnnualComparison('wotan', { year: '2023' });
    assert.equal(oldest.previousYear, 2022);
    assert.ok(requests.some((body) => body.tahun === 2022));

    requests.length = 0;
    globalThis.fetch = async (url, options) => {
      requests.push(JSON.parse(options.body));
      return { ok: true, json: async () => [] };
    };
    const empty = await fetchAnnualComparison('all');
    assert.equal(empty.categories.length, 3);
    assert.ok(empty.categories.every((category) => category.current === null && category.previous === null));
    assert.ok(requests.some((body) => body.tahun === empty.year && body.bulan_akhir === empty.currentYearEndMonth));
    assert.ok(requests.some((body) => body.tahun === empty.previousYear && body.bulan_akhir === 12));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.BASE_URL; else process.env.BASE_URL = originalBase;
    if (originalKey === undefined) delete process.env.API_KEY; else process.env.API_KEY = originalKey;
  }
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
    assert.equal(weekly.tanggal_akhir, '2024-12-31');
    assert.equal(weekly.lineData.pipa.columns.length, 2);
    assert.equal(requests[0].body.tanggal_awal, '2024-12-30');
    assert.equal(requests[0].body.tanggal_akhir, '2024-12-31');

    requests.length = 0;
    const weeklySplit = await fetchWeeklyProduction('wotan', { week: '2025-01-01' });
    assert.equal(weeklySplit.tanggal_akhir, '2025-01-05');
    assert.equal(weeklySplit.lineData.pipa.columns.length, 5);
    assert.equal(requests[0].body.tanggal_awal, '2025-01-01');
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
