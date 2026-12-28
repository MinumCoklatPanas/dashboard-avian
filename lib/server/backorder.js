import { backorderDateForPeriod, jakartaBackorderToday } from '../data/backorderPeriods.mjs';

const LOCATION_BY_PLANT = {
  wotan: ['IPW'],
  cirebon: ['IPC'],
  all: ['IPW', 'IPC'],
};

const BACKORDER_CACHE_KEY = '__dashboard_avian_backorder_cache__';
const BACKORDER_INFLIGHT_KEY = '__dashboard_avian_backorder_inflight__';

const BACKORDER_CACHE = globalThis[BACKORDER_CACHE_KEY] || new Map();
const BACKORDER_INFLIGHT = globalThis[BACKORDER_INFLIGHT_KEY] || new Map();

globalThis[BACKORDER_CACHE_KEY] = BACKORDER_CACHE;
globalThis[BACKORDER_INFLIGHT_KEY] = BACKORDER_INFLIGHT;
const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 180000;
// TEMPORARY: always fetch fresh data for the current month. Set to false to restore caching.
const DISABLE_CURRENT_MONTH_CACHE = true;

function getCacheTtlMs() {
  const parsed = Number.parseInt(process.env.BACKORDER_CACHE_TTL_MS || `${DEFAULT_CACHE_TTL_MS}`, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_CACHE_TTL_MS;
}

function setCacheValue(key, value, ttlMs) {
  BACKORDER_CACHE.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

function getCacheValue(key) {
  const entry = BACKORDER_CACHE.get(key);
  if (!entry) return null;

  if (Date.now() >= entry.expiresAt) {
    BACKORDER_CACHE.delete(key);
    return null;
  }

  return entry.value;
}

async function getOrSetCache(key, fetcher, { skipCache = false } = {}) {
  if (!skipCache) {
    const cached = getCacheValue(key);
    if (cached !== null) return cached;
  }

  const pendingRequest = BACKORDER_INFLIGHT.get(key);
  if (pendingRequest) {
    return pendingRequest;
  }

  const requestPromise = (async () => {
    const value = await fetcher();
    if (!skipCache) setCacheValue(key, value, getCacheTtlMs());
    return value;
  })();

  BACKORDER_INFLIGHT.set(key, requestPromise);

  try {
    return await requestPromise;
  } finally {
    BACKORDER_INFLIGHT.delete(key);
  }
}

function getBackendConfig() {
  const rawBaseUrl = process.env.BASE_URL;
  const rawApiKey = process.env.API_KEY;

  const baseUrl = String(rawBaseUrl || '').trim().replace(/\/+$/, '');
  const apiKey = String(rawApiKey || '').trim();

  if (!baseUrl || !apiKey) {
    throw new Error('BASE_URL or API_KEY is not configured on server environment');
  }

  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error('BASE_URL is invalid. Use full URL format like https://example.com/path');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('BASE_URL must use http or https protocol');
  }

  return {
    baseUrl,
    apiKey,
  };
}

function parseBackOrderNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const raw = String(value || '').trim();
  if (!raw) return 0;

  const normalized = raw.replace(/,/g, '');
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeItemNo(value) {
  return String(value || '').trim().toUpperCase();
}

function normalizeItemNoLoose(value) {
  return normalizeItemNo(value).replace(/[^A-Z0-9]/g, '');
}

function normalizeLocation(value) {
  return String(value || '').trim().toUpperCase();
}

function extractRowLocation(row) {
  return normalizeLocation(
    row?.Branch
      || row?.branch
      || row?.LocCode
      || row?.locCode
      || row?.Lokasi
      || row?.lokasi
      || row?.Location
      || row?.location
      || '',
  );
}

function filterRowsByLocation(rows, lokasi, options = {}) {
  const { keepUnknownLocation = false } = options;
  const expectedLocation = normalizeLocation(lokasi);

  return rows.filter((row) => {
    const rowLocation = extractRowLocation(row);
    if (!rowLocation) return keepUnknownLocation;
    return rowLocation === expectedLocation;
  });
}

function normalizeCategory(value) {
  const normalized = String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!normalized) return 'UNCATEGORIZED';

  if (normalized.replace(/\s+/g, '') === 'POWERMAX') {
    return 'POWER MAX';
  }

  return normalized;
}

function normalizeLine(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return 'unknown';
  if (normalized.includes('pipa')) return 'pipa';
  if (normalized.includes('fitting')) return 'fitting';
  if (normalized.includes('selang')) return 'selang';
  return normalized;
}

function normalizeMachineStatus(value) {
  return String(value || '').trim().toUpperCase();
}

function normalizeKeyName(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickRowValue(row, aliases) {
  if (!row || typeof row !== 'object') return undefined;

  const normalizedAliases = aliases.map((alias) => normalizeKeyName(alias));
  const entries = Object.entries(row);

  for (const [key, value] of entries) {
    const normalizedKey = normalizeKeyName(key);
    if (normalizedAliases.includes(normalizedKey)) {
      return value;
    }
  }

  return undefined;
}

function extractMachineCode(row, index) {
  const machineCode = pickRowValue(row, [
    'MachineCode',
    'machineCode',
    'machinecode',
    'Machine_Code',
    'machine_code',
    'MachineNo',
    'machineNo',
    'Machine Code',
    'Machine',
  ]);

  const normalized = String(machineCode || '').trim();
  return normalized || `Machine-${index + 1}`;
}

async function requestBackOrderByLocation({ baseUrl, apiKey, lokasi, tanggal, isHistorical, skipCache }) {
  const endpointName = isHistorical ? 'back-order-by-month' : 'back-order';
  const endpoint = `${baseUrl}/${endpointName}`;
  const timeoutMs = Number.parseInt(process.env.BACKEND_FETCH_TIMEOUT_MS || `${DEFAULT_TIMEOUT_MS}`, 10);
  const cacheKey = `${endpointName}::${normalizeLocation(lokasi)}::${isHistorical ? tanggal.slice(0, 7) : tanggal}`;
  const [tahun, bulan] = tanggal.split('-').map(Number);

  return getOrSetCache(cacheKey, async () => {
  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS)
    : undefined;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      cache: 'no-store',
      body: JSON.stringify(isHistorical ? { tahun, bulan, lokasi } : { lokasi, tanggal }),
      ...(signal ? { signal } : {}),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Backend ${endpointName} failed (${response.status}) for lokasi ${lokasi}: ${errorText || response.statusText}`);
    }

    const payload = await response.json();
    return Array.isArray(payload) ? payload : [];
  }, { skipCache });
}

async function requestRunningMachineByLocation({ baseUrl, apiKey, lokasi, tanggal, skipCache }) {
  const endpoint = `${baseUrl}/get-running-machine`;
  const timeoutMs = Number.parseInt(process.env.BACKEND_FETCH_TIMEOUT_MS || `${DEFAULT_TIMEOUT_MS}`, 10);
  const cacheKey = `get-running-machine::${normalizeLocation(lokasi)}::${tanggal}`;

  return getOrSetCache(cacheKey, async () => {
  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS)
    : undefined;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      cache: 'no-store',
      body: JSON.stringify({
        tanggal,
        lokasi,
      }),
      ...(signal ? { signal } : {}),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Backend get-running-machine failed (${response.status}) for lokasi ${lokasi}: ${errorText || response.statusText}`);
    }

    const payload = await response.json();
    return Array.isArray(payload) ? payload : [];
  }, { skipCache });
}

async function requestAverageProductionByLocation({ baseUrl, apiKey, lokasi, tanggal, skipCache }) {
  const endpoint = `${baseUrl}/average-production`;
  const timeoutMs = Number.parseInt(process.env.BACKEND_FETCH_TIMEOUT_MS || `${DEFAULT_TIMEOUT_MS}`, 10);
  const cacheKey = `average-production::${normalizeLocation(lokasi)}::${tanggal}`;

  return getOrSetCache(cacheKey, async () => {
  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS)
    : undefined;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      cache: 'no-store',
      body: JSON.stringify({
        tanggal,
        lokasi,
      }),
      ...(signal ? { signal } : {}),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Backend average-production failed (${response.status}) for lokasi ${lokasi}: ${errorText || response.statusText}`);
    }

    const payload = await response.json();
    return Array.isArray(payload) ? payload : [];
  }, { skipCache });
}

async function requestRecommendedProductionByLocation({ baseUrl, apiKey, lokasi, skipCache }) {
  const endpoint = `${baseUrl}/get-recommended-production`;
  const timeoutMs = Number.parseInt(process.env.BACKEND_FETCH_TIMEOUT_MS || `${DEFAULT_TIMEOUT_MS}`, 10);
  const cacheKey = `get-recommended-production::${normalizeLocation(lokasi)}`;

  return getOrSetCache(cacheKey, async () => {
  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS)
    : undefined;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      cache: 'no-store',
      body: JSON.stringify({ lokasi }),
      ...(signal ? { signal } : {}),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Backend get-recommended-production failed (${response.status}) for lokasi ${lokasi}: ${errorText || response.statusText}`);
    }

    const payload = await response.json();
    return Array.isArray(payload) ? payload : [];
  }, { skipCache });
}

function mapRunningMachineRow(rawRow, index) {
  const itemNo = String(rawRow?.ItemNo || rawRow?.itemNo || '').trim();
  const machine = String(
    rawRow?.MachineCode
      || rawRow?.machineCode
      || rawRow?.Machine
      || rawRow?.MachineNo
      || rawRow?.MachineName
      || rawRow?.Mesin
      || rawRow?.NoMesin
      || rawRow?.Line
      || `Machine-${index + 1}`,
  ).trim();

  const performanceRaw = rawRow?.Performance ?? rawRow?.performance;
  const performanceNumber = parseBackOrderNumber(performanceRaw);
  const performance = Number.isFinite(performanceNumber) && performanceRaw !== undefined && performanceRaw !== null && String(performanceRaw).trim() !== ''
    ? performanceNumber * 100
    : null;

  return {
    itemNo,
    machine,
    prodTon: parseBackOrderNumber(rawRow?.ProdTon ?? rawRow?.prodTon),
    performance,
    runningItem: String(rawRow?.RunningItem || rawRow?.ItemDesc || rawRow?.runningItem || '').trim() || '-',
  };
}

function buildRunningMachinesByItem(runningRows) {
  const map = new Map();

  runningRows.forEach((rawRow, index) => {
    const row = mapRunningMachineRow(rawRow, index);
    const itemKey = normalizeItemNo(row.itemNo);
    if (!itemKey) return;

    const current = map.get(itemKey) || {
      machines: [],
      totalProdTon: 0,
    };

    current.machines.push(row);
    current.totalProdTon += row.prodTon;
    map.set(itemKey, current);
  });

  return map;
}

function buildAverageProdByItem(averageRows) {
  const map = new Map();

  averageRows.forEach((row) => {
    const itemKey = normalizeItemNo(row?.ItemNo ?? row?.itemNo);
    if (!itemKey) return;

    const avgProdPerDay = parseBackOrderNumber(row?.AvgProdPerDay ?? row?.avgProdPerDay);
    if (!(avgProdPerDay > 0)) return;

    map.set(itemKey, avgProdPerDay);
  });

  return map;
}

const RECOMMENDATION_STATUS_BY_MACHINE_STATUS = {
  OFF: 'IDLE',
  OFF1: 'IDLE',
  OFF2: 'IDLE',
  LBR: 'IDLE',
  CHRM: 'REPAIR',
  OVHAUL: 'REPAIR',
  MRBC: 'REPAIR',
  'REP-INT': 'REPAIR',
  READY: 'IN_USE',
  '': 'IN_USE',
};

function buildRecommendedMachinesByItem(recommendedRows) {
  const map = new Map();

  recommendedRows.forEach((row, index) => {
    const compatibleItemValue = pickRowValue(row, [
      'CompatibleItem',
      'compatibleItem',
      'compatibleitem',
      'CompatibleItemNo',
      'compatibleItemNo',
      'Compatible Item',
      'Compatible Item No',
    ]);

    const itemKey = normalizeItemNo(compatibleItemValue);
    if (!itemKey) return;
    const itemKeyLoose = normalizeItemNoLoose(compatibleItemValue);

    const machineCode = extractMachineCode(row, index);
    const stdOutput = parseBackOrderNumber(pickRowValue(row, ['StdOutput', 'stdOutput', 'stdoutput']));
    const stockRatio = parseBackOrderNumber(pickRowValue(row, ['RatioStock', 'ratioStock', 'ratiostock']));
    const machinePrfm = parseBackOrderNumber(pickRowValue(row, ['MachinePrfm', 'machinePrfm', 'machineprfm']));
    const machineStatus = normalizeMachineStatus(pickRowValue(row, ['MachineStatus', 'machineStatus', 'machinestatus']));

    const normalizedStatus = RECOMMENDATION_STATUS_BY_MACHINE_STATUS[machineStatus] || 'IDLE';

    const option = {
      id: `${itemKey}-${machineCode}-${index}`,
      machine: machineCode,
      standardOutput: stdOutput,
      performance: machinePrfm * 100,
      runningItem: String(pickRowValue(row, ['RunningItemDescription', 'runningItemDescription', 'runningitemdescription']) ?? '-').trim() || '-',
      runningItemNo: String(pickRowValue(row, ['RunningItemNo', 'runningItemNo', 'runningitemno']) ?? '').trim(),
      stockRatio,
      status: normalizedStatus,
      rawStatus: machineStatus,
    };

    const strictCurrent = map.get(itemKey) || [];
    strictCurrent.push(option);
    map.set(itemKey, strictCurrent);

    if (itemKeyLoose) {
      const looseKey = `__LOOSE__${itemKeyLoose}`;
      const looseCurrent = map.get(looseKey) || [];
      looseCurrent.push(option);
      map.set(looseKey, looseCurrent);
    }
  });

  map.forEach((options, itemKey) => {
    const deduped = [];
    const seen = new Set();

    options.forEach((option) => {
      const key = `${option.machine}|${option.runningItemNo}|${option.standardOutput}|${option.rawStatus}`;
      if (seen.has(key)) return;
      seen.add(key);
      deduped.push(option);
    });

    deduped.sort((a, b) => b.standardOutput - a.standardOutput);
    map.set(itemKey, deduped);
  });

  return map;
}

function parseMouldCount(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const parsed = parseBackOrderNumber(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapBackOrderRow(rawRow, index, fallbackLokasi, runningMachineRef, avgProdPerDay, recommendedMachines) {
  const branch = String(rawRow?.Branch || '').trim() || fallbackLokasi;
  const itemNo = String(rawRow?.ItemNo || '').trim();
  // The current-month endpoint sends ItemDesc; back-order-by-month sends Description.
  const itemDesc = String(rawRow?.ItemDesc || rawRow?.Description || '').trim();
  const groupProd = normalizeCategory(rawRow?.GroupProd);
  const prodFam = String(rawRow?.ProdFam || '').trim();
  const sku = String(rawRow?.SKU || '').trim();
  const skuType = String(pickRowValue(rawRow, ['SKU Type']) ?? '').trim();
  const backOrder = parseBackOrderNumber(rawRow?.BackOrder);
  const totalProdTon = runningMachineRef?.totalProdTon || 0;
  const remainingBoTon = backOrder - totalProdTon;
  const rateTon = avgProdPerDay > 0 ? avgProdPerDay : null;
  const hkBo = rateTon ? backOrder / rateTon : null;
  const mouldTotal = parseMouldCount(pickRowValue(rawRow, ['jmlMld']));
  const mouldProd = parseMouldCount(pickRowValue(rawRow, ['mldActive']));

  return {
    id: `${branch}-${itemNo || 'row'}-${index}`,
    plant: branch,
    itemNo,
    desc: itemDesc,
    category: groupProd,
    line: normalizeLine(prodFam),
    velocity: sku,
    skuType,
    boTon: backOrder,
    remainingBoTon,
    runningProdTon: totalProdTon,
    runningMachines: runningMachineRef?.machines || [],
    recommendedMachines: recommendedMachines || [],
    rateTon,
    hkBo,
    mouldTotal,
    mouldProd,
  };
}

export async function fetchBackOrderData(plant = 'all', period) {
  const today = jakartaBackorderToday();
  const tanggal = backorderDateForPeriod(period ?? today.slice(0, 7), today);
  const isHistorical = tanggal.slice(0, 7) !== today.slice(0, 7);
  const skipCache = DISABLE_CURRENT_MONTH_CACHE && !isHistorical;
  const normalizedPlant = String(plant || 'all').toLowerCase();
  const locations = LOCATION_BY_PLANT[normalizedPlant] || LOCATION_BY_PLANT.all;
  const { baseUrl, apiKey } = getBackendConfig();

  const mergedRows = [];

  for (const lokasi of locations) {
    const [rows, runningMachineRows, averageProductionRows, recommendedProductionRows] = await Promise.all([
      requestBackOrderByLocation({ baseUrl, apiKey, lokasi, tanggal, isHistorical, skipCache }),
      requestRunningMachineByLocation({ baseUrl, apiKey, lokasi, tanggal, skipCache }),
      requestAverageProductionByLocation({ baseUrl, apiKey, lokasi, tanggal, skipCache }),
      requestRecommendedProductionByLocation({ baseUrl, apiKey, lokasi, skipCache }),
    ]);

    const filteredRows = filterRowsByLocation(rows, lokasi);
    const filteredRunningMachineRows = filterRowsByLocation(runningMachineRows, lokasi, { keepUnknownLocation: true });
    const filteredAverageProductionRows = filterRowsByLocation(averageProductionRows, lokasi, { keepUnknownLocation: true });
    const filteredRecommendedProductionRows = filterRowsByLocation(recommendedProductionRows, lokasi, { keepUnknownLocation: true });

    const runningMachinesByItem = buildRunningMachinesByItem(filteredRunningMachineRows);
    const averageProdByItem = buildAverageProdByItem(filteredAverageProductionRows);
    const recommendedMachinesByItem = buildRecommendedMachinesByItem(filteredRecommendedProductionRows);

    filteredRows.forEach((row, index) => {
      const itemKey = normalizeItemNo(row?.ItemNo);
      const itemKeyLoose = normalizeItemNoLoose(row?.ItemNo);
      const runningMachineRef = runningMachinesByItem.get(itemKey);
      const avgProdPerDay = averageProdByItem.get(itemKey) || null;
      const recommendedMachines =
        recommendedMachinesByItem.get(itemKey)
        || recommendedMachinesByItem.get(`__LOOSE__${itemKeyLoose}`)
        || [];
      mergedRows.push(mapBackOrderRow(row, index, lokasi, runningMachineRef, avgProdPerDay, recommendedMachines));
    });
  }

  return {
    plant: normalizedPlant,
    locations,
    date: tanggal,
    items: mergedRows,
  };
}
