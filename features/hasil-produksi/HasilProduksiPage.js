'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getHasilProduksiMetrics, getMachineData, getHarianProduksiLineData, periodLabel } from '../../lib/data/hasilProduksi';
import { formatProductionDate, jakartaToday, previousDay, productionMonths, productionWeeks, productionYears } from '../../lib/data/productionPeriods';
import { withUnavailableSelang } from '../../lib/data/productionCategories.mjs';
import AnnualProductionSummary from './AnnualProductionSummary';
import PeriodDropdown from './PeriodDropdown';

const MACHINE_STATUS_STYLES = {
  Running: 'bg-green-500/10 text-green-600 border-green-500/20',
  Overhaul: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  'Repair Internal': 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  'Repair External': 'bg-red-500/10 text-red-600 border-red-500/20',
  'No Order': 'bg-slate-500/10 text-slate-600 border-slate-500/20',
  'No Active': 'bg-gray-500/10 text-gray-600 border-gray-500/20',
  Chrome: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
};

const MACHINE_TYPE_STYLES = {
  Extruder: { border: 'border-primary/20', text: 'text-primary', badge: 'bg-primary/10 text-primary' },
  Injection: { border: 'border-secondary/20', text: 'text-secondary', badge: 'bg-secondary/15 text-secondary' },
  Selang: { border: 'border-cyan-500/20', text: 'text-cyan-600', badge: 'bg-cyan-500/15 text-cyan-600' },
};

const PERFORMANCE_BUCKETS = [
  { key: 'perfLt60', label: '< 60%', box: 'bg-red-500/5 border-red-500/10', labelColor: 'text-red-600/80', color: 'text-red-600' },
  { key: 'perf60to80', label: '60-80%', box: 'bg-amber-500/5 border-amber-500/10', labelColor: 'text-amber-600/80', color: 'text-amber-600' },
  { key: 'perfGe80', label: '>= 80%', box: 'bg-emerald-500/5 border-emerald-500/10', labelColor: 'text-emerald-600/80', color: 'text-emerald-600' },
];

export default function HasilProduksiPage({ allowedFactories, produksiSubmenu = 'hasil_produksi', onChangeProduksiSubmenu }) {
  const canViewAll = allowedFactories.length > 1;
  const [period, setPeriod] = useState('monthly');
  const [today, setToday] = useState('');
  const [selectedWeek, setSelectedWeek] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [factory, setFactory] = useState(canViewAll ? 'all' : allowedFactories[0]);
  const [openGroups, setOpenGroups] = useState({});
  const [openHasilSections, setOpenHasilSections] = useState({ pipa: true, fitting: true, selang: true });
  const [hpFiltersExpanded, setHpFiltersExpanded] = useState(false);
  const [hpDashboardOpen, setHpDashboardOpen] = useState(false);
  const [dashboardMenuPosition, setDashboardMenuPosition] = useState({});
  const dashboardTriggerRef = useRef(null);
  const [dailyApiData, setDailyApiData] = useState(null);
  const [dailyApiLoading, setDailyApiLoading] = useState(false);
  const [dailyApiError, setDailyApiError] = useState('');

  const isHasil = produksiSubmenu === 'hasil_produksi';
  const isPerforma = produksiSubmenu === 'performa_mesin';

  useEffect(() => {
    const date = jakartaToday();
    const yesterday = previousDay(date);
    setToday(date);
    setSelectedWeek(productionWeeks(yesterday)[0]?.value || '');
    setSelectedMonth(yesterday.slice(0, 7));
    setSelectedYear(date.slice(0, 4));
  }, []);

  useEffect(() => {
    if (isPerforma && factory === 'all') {
      setFactory('wotan');
    }
  }, [isPerforma, factory]);

  useEffect(() => {
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setHpDashboardOpen(false);
    };
    if (hpDashboardOpen) {
      htmlEl.classList.add('hp-dashboard-open');
      bodyEl.classList.add('hp-dashboard-open');
      document.addEventListener('keydown', handleKeyDown);
    } else {
      htmlEl.classList.remove('hp-dashboard-open');
      bodyEl.classList.remove('hp-dashboard-open');
    }

    return () => {
      htmlEl.classList.remove('hp-dashboard-open');
      bodyEl.classList.remove('hp-dashboard-open');
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [hpDashboardOpen]);

  const metrics = useMemo(() => getHasilProduksiMetrics(factory, period), [factory, period]);
  const machineData = useMemo(() => getMachineData(factory, 'monthly'), [factory]);
  const harianLineData = useMemo(() => getHarianProduksiLineData(factory, period), [factory, period]);
  const isYearly = period === 'yearly';
  const isBackendPeriodMode = isHasil && (period === 'daily' || period === 'weekly' || period === 'monthly' || period === 'yearly');
  const yesterday = today ? previousDay(today) : '';
  const weeks = useMemo(() => yesterday ? productionWeeks(yesterday) : [], [yesterday]);
  const years = useMemo(() => today ? productionYears(today) : [], [today]);
  const monthlyYears = useMemo(() => yesterday ? productionYears(yesterday) : [], [yesterday]);
  const months = useMemo(() => yesterday ? productionMonths(selectedMonth.slice(0, 4), yesterday) : [], [selectedMonth, yesterday]);
  const selection = period === 'weekly' ? selectedWeek : period === 'monthly' ? selectedMonth : period === 'yearly' ? selectedYear : '';
  const selectedPeriodLabel = !today ? ''
    : period === 'daily' ? formatProductionDate(yesterday)
      : period === 'weekly' ? weeks.find((week) => week.value === selectedWeek)?.label.split(' : ')[1]
        : period === 'monthly' ? `${months.find((month) => month.value === selectedMonth.slice(5, 7))?.label} ${selectedMonth.slice(0, 4)}`
          : `Tahun ${selectedYear}`;
  const requestKey = `${factory}:${period}:${selection}`;
  const isHistorical = !!today && (period === 'weekly' ? selectedWeek !== weeks[0]?.value
    : period === 'monthly' ? selectedMonth !== yesterday.slice(0, 7)
      : period === 'yearly' ? selectedYear !== today.slice(0, 4) : false);

  useEffect(() => {
    if (!isBackendPeriodMode || !today) {
      setDailyApiData(null);
      setDailyApiError('');
      setDailyApiLoading(false);
      return;
    }

    const controller = new AbortController();
    const fetchDailyData = async () => {
      try {
        setDailyApiLoading(true);
        setDailyApiError('');
        const params = new URLSearchParams({ factory });
        if (period === 'weekly') params.set('week', selection);
        if (period === 'monthly') params.set('month', selection);
        if (period === 'yearly') params.set('year', selection);
        const response = await fetch(`/api/hasil-produksi/${period}?${params}`, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!response.ok) {
          const failed = await response.json().catch(() => null);
          throw new Error(failed?.error || failed?.message || 'Gagal mengambil data harian produksi.');
        }

        const payload = await response.json();
        setDailyApiData({ key: requestKey, payload });
      } catch (error) {
        if (error?.name === 'AbortError') return;
        setDailyApiData(null);
        setDailyApiError(error instanceof Error ? error.message : 'Gagal mengambil data harian produksi.');
      } finally {
        if (!controller.signal.aborted) {
          setDailyApiLoading(false);
        }
      }
    };

    fetchDailyData();
    return () => controller.abort();
  }, [factory, isBackendPeriodMode, period, requestKey, selection, today]);

  const currentApiData = dailyApiData?.key === requestKey ? dailyApiData.payload : null;
  const showProductionData = !isHistorical || !!currentApiData;
  const activeMetrics = isBackendPeriodMode && currentApiData?.metrics ? currentApiData.metrics : metrics;
  const cards = withUnavailableSelang(factory, activeMetrics.cards, (card) => /selang$/i.test(card.title), {
    title: 'Hasil Produksi Selang', target: '—', actual: '—', pct: '—', gap: '—', unavailable: true,
  });
  const kpi = activeMetrics.kpi;
  const activeHarianLineData = isBackendPeriodMode && currentApiData?.lineData ? currentApiData.lineData : harianLineData;
  const formatTon = (value) => Number(value || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const performaCards = useMemo(() => {
    const typeOrder = ['Extruder', 'Injection', 'Selang'];
    const statusOrder = ['Running', 'Overhaul', 'Repair Internal', 'Repair External', 'No Order', 'No Active', 'Chrome'];

    const typeMeta = {
      Extruder: {
        title: 'EXTRUSION',
        icon: 'precision_manufacturing',
        statusLabel: 'STATUS DICE',
      },
      Injection: {
        title: 'INJECTION',
        icon: 'grid_view',
        statusLabel: 'STATUS MOULD',
      },
      Selang: {
        title: 'SELANG',
        icon: 'water',
        statusLabel: 'STATUS LINE',
      },
    };

    const grouped = typeOrder
      .map((type) => {
        const items = machineData.details.filter((row) => row.type === type);
        if (!items.length) return factory === 'wotan' && type === 'Selang' ? { ...typeMeta[type], type, unavailable: true } : null;

        const statusCounts = statusOrder.reduce((acc, key) => {
          acc[key] = items.filter((m) => m.status === key).length;
          return acc;
        }, {});

        const perfLt60 = items.filter((m) => m.performanceValue < 60).length;
        const perf60to80 = items.filter((m) => m.performanceValue >= 60 && m.performanceValue < 80).length;
        const perfGe80 = items.filter((m) => m.performanceValue >= 80).length;

        return {
          ...typeMeta[type],
          type,
          total: items.length,
          statusCounts,
          perfLt60,
          perf60to80,
          perfGe80,
        };
      })
      .filter(Boolean);

    return grouped;
  }, [factory, machineData.details]);

  const groupedMachineDetails = useMemo(() => {
    const byType = {
      Extruder: machineData.details.filter((m) => m.type === 'Extruder'),
      Injection: machineData.details.filter((m) => m.type === 'Injection'),
      Selang: machineData.details.filter((m) => m.type === 'Selang'),
    };

    return [
      { type: 'Extruder', title: 'Rincian Mesin Extruder', icon: 'precision_manufacturing', rows: byType.Extruder },
      { type: 'Injection', title: 'Rincian Mesin Injection', icon: 'grid_view', rows: byType.Injection },
      { type: 'Selang', title: 'Rincian Mesin Selang', icon: 'water', rows: byType.Selang },
    ].filter((g) => g.rows.length > 0);
  }, [machineData.details]);

  const isGroupOpen = (type) => openGroups[type] !== false;

  const toggleGroup = (type) => {
    setOpenGroups((prev) => ({
      ...prev,
      [type]: prev[type] === false,
    }));
  };

  const isHasilSectionOpen = (section) => openHasilSections[section] === true;

  const toggleHasilSection = (section) => {
    setOpenHasilSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const panelHeaderTitle = isHasil ? 'Hasil Produksi Pabrik' : 'Performa Mesin Pabrik';
  const kpiSummaryContainerId = factory === 'all' ? 'hp-all-kpi-summary-container' : factory === 'wotan' ? 'wotan-kpi-summary-container' : 'cirebon-kpi-summary-container';
  const parameterContainerId = factory === 'all' ? 'hp-all-parameter-container' : factory === 'wotan' ? 'wotan-parameter-container' : 'cirebon-parameter-container';

  return (
    <section id="panel-hasil_produksi" className="panel-transition space-y-gutter-lg">
      <div className="pb-3 border-b border-outline-variant/40">
        <div className="flex items-center gap-3">
          <div>
            <h2 id="hp-header-title" className="font-headline-lg text-2xl lg:text-3xl font-black text-on-surface tracking-tight">{panelHeaderTitle}</h2>
          </div>
        </div>
      </div>

      <div id="hp-sticky-bar" className={`sticky top-[106px] z-30 bg-surface/95 backdrop-blur-md rounded-2xl border border-outline-variant/60 shadow-sm select-none ${hpFiltersExpanded ? 'hp-filters-expanded' : ''}`}>
        <button
          id="hp-filter-toggle"
          type="button"
          aria-controls="hp-filter-options"
          aria-expanded={hpFiltersExpanded}
          onClick={() => setHpFiltersExpanded((prev) => !prev)}
        >
          <span id="hp-filter-toggle-icon" className="material-symbols-outlined text-sm">{hpFiltersExpanded ? 'expand_less' : 'tune'}</span>
          <span id="hp-filter-toggle-label">{hpFiltersExpanded ? 'Tutup filter' : 'Filter Produksi'}</span>
          {selectedPeriodLabel && <span id="hp-filter-toggle-period">({selectedPeriodLabel})</span>}
        </button>

        <div id="hp-filter-options" className="flex flex-wrap items-end gap-3">
          <div id="hp-factory-filter-container" className="flex flex-col gap-1.5 min-w-0">
            <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Pilih Pabrik:</span>
            <div id="hp-factory-buttons" className="flex items-center bg-surface-container-high p-1 rounded-xl border border-outline-variant/60 w-fit">
              {[
                { id: 'all', btnId: 'btn-factory-all', label: 'All', icon: 'domain' },
                { id: 'wotan', btnId: 'btn-factory-wotan', label: 'IPW', icon: 'factory', iconSize: 'text-[13px]' },
                { id: 'cirebon', btnId: 'btn-factory-cirebon', label: 'IPC', icon: 'domain' },
              ].filter((item) => (item.id === 'all' ? canViewAll && !isPerforma : allowedFactories.includes(item.id))).map((item) => (
                <button key={item.id} id={item.btnId} type="button" onClick={() => setFactory(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold font-label-mono transition-all duration-200 active:scale-95 ${factory === item.id ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest'}`}>
                  <span className={`material-symbols-outlined ${item.iconSize || 'text-sm'}`}>{item.icon}</span>
                  <span className="font-black">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div id="hp-period-filter-container" aria-label="Filter periode hasil produksi" className="flex flex-col gap-1.5 min-w-0">
            <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Pilih Periode:</span>
            <div id="hp-period-buttons" className="flex flex-wrap items-center gap-1 bg-surface-container-high p-1 rounded-xl border border-outline-variant/60 w-fit">
            {[
              { key: 'daily', id: 'btn-hp-period-daily', label: 'H-1' },
              { key: 'weekly', id: 'btn-hp-period-weekly', label: 'Mingguan' },
              { key: 'monthly', id: 'btn-hp-period-monthly', label: 'Bulanan' },
              { key: 'yearly', id: 'btn-hp-period-yearly', label: 'Tahunan' },
            ].map((p) => (
              <button
                key={p.key}
                id={p.id}
                onClick={() => setPeriod(p.key)}
                className={`hp-period-btn px-3 py-1.5 rounded-lg text-xs font-bold font-label-mono transition-all active:scale-95 flex items-center gap-1.5 ${
                  period === p.key ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest'
                }`}
              >
                {p.label}
              </button>
            ))}
            </div>
          </div>
          {today && <div className={`hp-date-picker-group ${period === 'daily' ? 'hp-date-picker-daily' : ''}`} id="hp-date-picker-group">
            {period === 'daily' && <span className="hp-daily-period-label" id="hp-daily-period-label">{formatProductionDate(previousDay(today))}</span>}
            {period === 'weekly' && (
              <PeriodDropdown id="hp-week-picker" label="Minggu:" ariaLabel="Pilih minggu produksi" options={weeks} value={selectedWeek} onChange={setSelectedWeek} />
            )}
            {period === 'monthly' && (
              <PeriodDropdown id="hp-month-picker" label="Bulan:" ariaLabel="Pilih bulan produksi" options={months} value={selectedMonth.slice(5, 7)} onChange={(month) => setSelectedMonth(`${selectedMonth.slice(0, 4)}-${month}`)} />
            )}
            {(period === 'monthly' || period === 'yearly') && (
              <PeriodDropdown
                id="hp-year-picker"
                label="Tahun:"
                ariaLabel="Pilih tahun produksi"
                options={(period === 'yearly' ? years : monthlyYears).map((year) => ({ value: year, label: year }))}
                value={period === 'yearly' ? selectedYear : selectedMonth.slice(0, 4)}
                onChange={(year) => {
                  if (period === 'yearly') setSelectedYear(year);
                  else {
                    const month = Math.min(Number(selectedMonth.slice(5, 7)), year === yesterday.slice(0, 4) ? Number(yesterday.slice(5, 7)) : 12);
                    setSelectedMonth(`${year}-${String(month).padStart(2, '0')}`);
                  }
                }}
              />
            )}
          </div>}
        </div>

        <div id="hp-dashboard-picker">
          <button
            id="hp-dashboard-trigger"
            ref={dashboardTriggerRef}
            type="button"
            aria-controls="hp-dashboard-overlay"
            aria-expanded={hpDashboardOpen}
            onClick={() => {
              const rect = dashboardTriggerRef.current?.getBoundingClientRect();
              if (rect) setDashboardMenuPosition({ top: rect.bottom + 8, left: Math.max(8, rect.right - 300) });
              setHpDashboardOpen(true);
            }}
          >
            <span className="material-symbols-outlined text-sm">layers</span>
            <span id="hp-dashboard-trigger-desktop">Operasional Produksi: {isHasil ? 'Ringkasan Produksi' : 'Performa Mesin'}</span>
            <span id="hp-dashboard-trigger-mobile">{isHasil ? 'Dashboard Produksi' : 'Performa Mesin'}</span>
            <span className="material-symbols-outlined text-sm">expand_more</span>
          </button>
        </div>
      </div>

      {hpDashboardOpen && createPortal(<div
        id="hp-dashboard-overlay"
        aria-hidden={!hpDashboardOpen}
        className={hpDashboardOpen ? 'is-open' : ''}
        onClick={() => setHpDashboardOpen(false)}
      >
        <div id="hp-dashboard-menu" role="dialog" aria-label="Pilih dashboard Produksi" style={dashboardMenuPosition} onClick={(event) => event.stopPropagation()}>
          <div id="hp-dashboard-menu-header" className="px-2 py-2 border-b border-outline-variant/50">
            <span className="text-xs font-black text-on-surface uppercase">Operasional Produksi</span>
            <button
              id="hp-dashboard-sheet-close"
              type="button"
              aria-label="Tutup pilihan dashboard"
              className="material-symbols-outlined text-on-surface-variant"
              onClick={() => setHpDashboardOpen(false)}
            >
              close
            </button>
          </div>
          {[
            { key: 'hasil_produksi', label: '1 \u00a0 Ringkasan Produksi' },
            { key: 'performa_mesin', label: '2 \u00a0 Performa Mesin' },
          ].map((option, index) => (
            <button key={option.key} type="button" className={`hp-dashboard-option flex items-center justify-between rounded-lg px-3 py-3 text-xs font-bold ${index === 0 ? 'mt-2' : ''} ${produksiSubmenu === option.key ? 'is-active' : 'text-on-surface-variant'}`} onClick={() => { onChangeProduksiSubmenu?.(option.key); setHpDashboardOpen(false); }}>
              <span>{option.label}</span>
              {produksiSubmenu === option.key && <span className="material-symbols-outlined text-sm">check</span>}
            </button>
          ))}
          <button type="button" disabled className="hp-dashboard-option flex items-center justify-between rounded-lg px-3 py-3 text-xs font-bold text-on-surface-variant opacity-50 cursor-not-allowed">
            <span>3 &nbsp; Lainnya</span>
            <span className="text-[10px]">Segera hadir</span>
          </button>
        </div>
      </div>, document.body)}

      {isHasil && isBackendPeriodMode && dailyApiLoading ? (
        <div className="bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-xs font-bold text-on-surface-variant flex items-center gap-2">
          <span className="material-symbols-outlined text-base animate-pulse">sync</span>
          Memuat data hasil produksi {periodLabel[period]?.toLowerCase() || period} dari backend...
        </div>
      ) : null}

      {isHasil && isBackendPeriodMode && dailyApiError ? (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-xs font-bold text-red-600 flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          {dailyApiError}
        </div>
      ) : null}

      {isHasil && showProductionData ? (
      <div id={`hasil-produksi-${factory}-elem`} className="space-y-gutter-lg">
      <div id={kpiSummaryContainerId} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-card-gap">
        <div className="bg-surface-container border border-outline-variant p-4 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <div className="hp-kpi-header">
              <p className="font-label-mono text-on-surface-variant text-xs uppercase font-extrabold">Target</p>
            </div>
            <h4 className="font-display-lg text-xl font-black text-on-surface mt-1">{kpi.target}</h4>
          </div>
        </div>

        <div className="bg-surface-container border border-outline-variant p-4 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <div className="hp-kpi-header">
              <p className="font-label-mono text-on-surface-variant text-xs uppercase font-extrabold">Aktual</p>
            </div>
            <h4 className="font-display-lg text-xl font-black text-primary mt-1">{kpi.actual}</h4>
          </div>
        </div>

        <div className="bg-surface-container border border-outline-variant p-4 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <div className="hp-kpi-header">
              <p className="font-label-mono text-on-surface-variant text-xs uppercase font-extrabold">Pencapaian</p>
            </div>
            <h4 className="hp-kpi-achievement font-display-lg text-xl font-black mt-1">{kpi.achievement}</h4>
          </div>
        </div>
      </div>
      </div>
      ) : null}

      {isHasil && showProductionData ? (
      <div id={parameterContainerId} className={`grid grid-cols-1 ${cards.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'} gap-card-gap`}>
        {cards.map((card) => (
          (() => {
            const pctVal = parseFloat(card.pct);
            const isMet = pctVal >= 100;
            const category = card.title.replace(/^Hasil Produksi\s+/i, '').toLowerCase();
            const average = activeHarianLineData[category]?.rows?.find((row) => row.isTotal)?.monthly;
            const averageUnit = isYearly ? 'bulan' : 'hari';
            const actualStyle = category === 'fitting'
              ? { box: 'bg-secondary/5 border-secondary/20', divider: 'border-secondary/15', text: 'text-secondary' }
              : { box: 'bg-primary/5 border-primary/20', divider: 'border-primary/15', text: 'text-primary' };
            if (card.unavailable) {
              return (
          <article key={card.title} className="hp-parameter-card hp-parameter-unavailable border rounded-2xl shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-outline-variant/60">
                <h3 className="font-headline-md text-xl font-black tracking-tight">Selang</h3>
                <span className="inline-flex items-center rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600">Disiapkan</span>
              </div>
              <div className="grid grid-cols-2 gap-3.5 mt-5">
                {['Target', 'Aktual'].map((label) => (
                  <div key={label} className="border rounded-xl p-3.5">
                    <span className="text-xs font-extrabold uppercase">{label}</span>
                    <h4 className="text-xl font-black mt-1">—</h4>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 pt-3.5 border-t border-outline-variant/40 text-xs font-bold">
              <div className="flex justify-between gap-2 mb-2"><span>Realisasi Target</span><span>Disiapkan</span></div>
              <div className="h-3 rounded-full bg-slate-300" />
              <p className="mt-2 text-[11px] font-medium">Data Selang belum tersedia untuk IPW.</p>
            </div>
          </article>
              );
            }
            return (
          <article key={card.title} className="hp-parameter-card bg-surface-container border border-outline-variant p-6 rounded-2xl transition-all shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-outline-variant/60">
                <h3 className="font-headline-md text-xl font-black text-on-surface tracking-tight">{card.title.replace(/^Hasil Produksi\s+/i, '')}</h3>
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-bold font-mono border shadow-sm ${isMet ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30' : 'bg-red-500/15 text-red-600 border-red-500/30'}`}>
                  <span className="material-symbols-outlined text-sm">{isMet ? 'trending_up' : 'trending_down'}</span> {card.pct}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3.5 mt-5">
                <div className="bg-surface-container-high/70 border border-outline-variant/60 rounded-xl p-3.5">
                  <span className="block mb-1.5 text-xs font-label-mono uppercase tracking-wider font-extrabold text-on-surface-variant">Target</span>
                  <h4 className="font-display-lg text-xl lg:text-2xl font-black text-on-surface">{card.target}</h4>
                  <div className="mt-3 pt-2 border-t border-outline-variant/30 flex flex-col gap-0.5 text-xs">
                    <span className="text-on-surface-variant font-medium">Rata-rata/{averageUnit}:</span>
                    <span className="font-mono font-bold text-on-surface">{average?.target == null ? '—' : `${formatTon(average.target)} Ton/${averageUnit}`}</span>
                  </div>
                </div>
                <div className={`border rounded-xl p-3.5 ${actualStyle.box}`}>
                  <span className={`block mb-1.5 text-xs font-label-mono uppercase tracking-wider font-extrabold ${actualStyle.text}`}>Aktual</span>
                  <h4 className={`font-display-lg text-xl lg:text-2xl font-black ${actualStyle.text}`}>{card.actual}</h4>
                  <div className={`mt-3 pt-2 border-t flex flex-col gap-0.5 text-xs ${actualStyle.divider}`}>
                    <span className="text-on-surface-variant font-medium">Rata-rata/{averageUnit}:</span>
                    <span className={`font-mono font-bold ${actualStyle.text}`}>{average?.actual == null ? '—' : `${formatTon(average.actual)} Ton/${averageUnit}`}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-5 pt-3.5 border-t border-outline-variant/40">
              <div className="flex justify-between items-center text-xs font-mono mb-2">
                <span className="text-on-surface-variant font-bold">Realisasi Target</span>
                <span className={`font-black ${card.gap.startsWith('+') ? 'text-emerald-600' : 'text-red-600'}`}>Selisih: {card.gap}</span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-3 overflow-hidden p-0.5 border border-outline-variant/40">
                <div className={`${isMet ? 'bg-emerald-500' : 'bg-red-500'} h-2 rounded-full transition-all duration-500 shadow-sm`} style={{ width: `${Math.min(pctVal, 100)}%` }} />
              </div>
            </div>
          </article>
            );
          })()
        ))}
      </div>
      ) : null}

      {isHasil && isYearly && selectedYear && <AnnualProductionSummary factory={factory} year={selectedYear} />}

      {isHasil && showProductionData ? (
      <div className="hp-production-table-panel bg-surface-container border border-outline-variant rounded-2xl shadow-sm overflow-hidden">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center px-6 py-4 border-b border-outline-variant/60 gap-4 bg-surface-container-low/20">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-2xl">table_chart</span>
            <div>
              <h3 className="font-headline-md text-lg font-bold text-on-surface">{isYearly ? 'Hasil Produksi Bulanan' : 'Hasil Produksi Harian'}</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-red-600 text-xs font-extrabold">
              <span className="w-2 h-2 bg-red-500 rounded-full pulse" />Merah: di bawah target
            </span>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {[
            { key: 'pipa', title: 'Pipa', color: 'text-primary', icon: 'precision_manufacturing' },
            { key: 'fitting', title: 'Fitting', color: 'text-secondary', icon: 'grid_view' },
            { key: 'selang', title: 'Selang', color: 'text-cyan-600', icon: 'water' },
          ].filter((cfg) => (cfg.key === 'selang' ? (activeHarianLineData.selang?.rows || []).length > 0 : true)).map((cfg) => {
            const sectionData = activeHarianLineData[cfg.key] || { columns: [], rows: [] };
            const columns = sectionData.columns || [];
            const rows = sectionData.rows || [];
            const tablePrefix = factory === 'all' ? 'hp-all' : factory;
            const tableSuffix = cfg.key === 'pipa' ? 'pipe' : cfg.key;
            return (
              <div key={cfg.key} className="space-y-3">
                <button
                  type="button"
                  onClick={() => toggleHasilSection(cfg.key)}
                  aria-expanded={isHasilSectionOpen(cfg.key)}
                  aria-controls={`hasil-produksi-${cfg.key}`}
                  className={`w-full text-left flex items-center justify-between gap-2 ${cfg.color}`}
                >
                  <h4 className="text-xs font-black uppercase tracking-wider flex items-center gap-2 font-label-mono">
                    <span className="material-symbols-outlined text-base">{cfg.icon}</span>
                    {cfg.title}
                  </h4>
                  <span className="material-symbols-outlined text-on-surface-variant text-base">
                    {isHasilSectionOpen(cfg.key) ? 'expand_less' : 'expand_more'}
                  </span>
                </button>

                <div
                  id={`hasil-produksi-${cfg.key}`}
                  className={`${isHasilSectionOpen(cfg.key) ? 'block' : 'hidden'} overflow-x-auto custom-scrollbar border border-outline-variant/50 rounded-xl`}
                >
                  <table id={`${tablePrefix}-${tableSuffix}-table`} className={`hp-fixed-family-table w-full text-on-surface ${isYearly ? 'hp-monthly-detail-table' : 'border-collapse text-left'}`} style={{ '--hp-numeric-cols': columns.length + 3 }}>
                    <colgroup>
                      <col />
                      {Array.from({ length: columns.length + 3 }, (_, index) => <col key={index} />)}
                    </colgroup>
                    <thead>
                      <tr className={isYearly ? '' : 'bg-surface-container-high border-b border-outline-variant font-label-mono uppercase tracking-wider'}>
                        <th rowSpan={2} className={isYearly ? '' : 'text-left border-r border-outline-variant/60'}>Lini &amp; Product Family</th>
                        <th colSpan={3} className={isYearly ? '' : 'text-center border-r border-outline-variant/60'}>Hasil Produksi Bulanan (Ton/{isYearly ? 'Bulan' : 'Hari'})</th>
                        {columns.map((col) => (
                          <th rowSpan={2} key={`${cfg.key}-${col.key}-col`} className={isYearly ? '' : 'text-center whitespace-nowrap border-r border-outline-variant/40'}>
                            {col.label}
                          </th>
                        ))}
                      </tr>
                      <tr className={isYearly ? '' : 'bg-surface-container-low border-b border-outline-variant/60 font-label-mono uppercase'}>
                        {['Target Pabrik', 'Aktual', '% Pencapaian'].map((label, index) => (
                          <th key={label} className={isYearly ? '' : 'text-center border-r border-outline-variant/30'}>
                            {label}
                            {index < 2 && <><br />(Rata-rata/{isYearly ? 'bln' : 'hari'})</>}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className={isYearly ? '' : 'divide-y divide-outline-variant/30 text-sm font-semibold'}>
                      {rows.map((line) => {
                        const cellClass = isYearly ? '' : 'text-center whitespace-nowrap border-r border-outline-variant/30';
                        const rowClass = isYearly
                          ? (line.isTotal ? 'hp-monthly-total-row' : '')
                          : line.isTotal
                            ? 'bg-surface-container-high font-bold border-t border-outline-variant/60'
                            : 'hover:bg-surface-container-high/40 transition-colors';
                        return (
                        <tr key={`${cfg.key}-${line.key}`} className={rowClass}>
                          <td className={isYearly
                            ? `font-bold ${line.isTotal ? 'text-slate-900' : 'text-slate-700'}`
                            : `text-left border-r border-outline-variant/30 text-on-surface ${line.isTotal ? 'font-black' : 'font-semibold'}`}>
                            <div className="flex items-center gap-2">
                              {!isYearly && !line.isTotal && <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-on-surface-variant/50" />}
                              <span className="min-w-0">{line.isTotal ? 'Total' : line.label}</span>
                            </div>
                          </td>
                          <td className={`${cellClass} font-mono font-bold text-on-surface-variant`}>
                            {formatTon(line.monthly.target)}
                          </td>
                          <td className={`${cellClass} font-mono font-black text-on-surface`}>
                            {formatTon(line.monthly.actual)}
                          </td>
                          <td className={`${cellClass} font-mono font-black ${line.monthly.pct >= 100 ? 'text-on-surface' : 'text-red-600'}`}>
                            {line.monthly.pct.toFixed(1)}%
                          </td>
                          {line.cells.map((cell) => (
                            <td key={`${cfg.key}-${line.key}-${cell.key}`} className={cellClass}>
                              {cell.actual === 0 ? (
                                <span className="text-on-surface-variant opacity-40 font-mono">0</span>
                              ) : (
                                <span className={isYearly
                                  ? `hp-monthly-actual-value ${cell.met ? 'is-achieved' : 'is-below-target'}`
                                  : `font-mono font-black ${cell.met ? 'text-on-surface' : 'text-red-600'}`}>
                                  {formatTon(cell.actual)}
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      ) : null}

      {isPerforma ? (
      <>
        <div className="bg-surface-container border border-outline-variant rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-outline-variant/60 pb-3">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-3xl bg-primary/10 p-2.5 rounded-2xl font-black">bar_chart</span>
              <div>
                <h3 className="font-headline-md text-lg font-black text-on-surface">Performa Mesin</h3>
                <p className="text-xs text-on-surface-variant font-medium">Ringkasan status operasional dan pencapaian target performance (Standar: 90%)</p>
              </div>
            </div>
          </div>

          <div className={`grid grid-cols-1 ${performaCards.length > 2 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-6`}>
            {performaCards.map((card) => {
              const typeStyle = MACHINE_TYPE_STYLES[card.type];
              return (
              <article key={card.type} className={`bg-surface-container-high/60 border ${typeStyle.border} p-5 rounded-2xl space-y-4 shadow-sm hover:shadow transition-all duration-300`}>
                <div className="flex items-center justify-between">
                  <h4 className={`text-xs font-black ${typeStyle.text} uppercase font-label-mono flex items-center gap-1.5`}>
                    <span className="material-symbols-outlined text-base">{card.icon}</span>
                    {card.title}
                  </h4>
                  <span className={`text-xs font-black px-2.5 py-1 rounded-full ${typeStyle.badge}`}>{card.unavailable ? '—' : card.total} Mesin</span>
                </div>

                {card.unavailable ? <p className="pt-2 text-xs font-semibold text-on-surface-variant">Data Selang belum tersedia untuk IPW.</p> : (
                <div className="space-y-3 pt-2">
                  <div>
                    <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider mb-1.5">{card.statusLabel}:</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(MACHINE_STATUS_STYLES).map(([status, statusStyle]) => (
                        <span key={status} className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-black uppercase ${statusStyle}`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {status}: {card.statusCounts[status]}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-outline-variant/30">
                    <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider mb-2">Performance:</p>
                    <div className="grid grid-cols-3 gap-2">
                      {PERFORMANCE_BUCKETS.map((bucket) => (
                        <div key={bucket.key} className={`border rounded-lg p-2 flex flex-col ${bucket.box}`}>
                          <span className={`text-[9px] uppercase font-black tracking-wider ${bucket.labelColor}`}>{bucket.label}</span>
                          <span className={`text-sm font-black mt-0.5 ${bucket.color}`}>{card[bucket.key]} Mesin</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                )}
              </article>
              );
            })}
          </div>
        </div>

        <div className="space-y-6 pt-4 border-t border-outline-variant/30">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface-container border border-outline-variant px-6 py-4 rounded-2xl shadow-sm">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-2xl font-bold">settings_input_component</span>
              <div>
                <h3 className="font-headline-md text-lg font-bold text-on-surface">Rincian Performa Mesin</h3>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {groupedMachineDetails.map((group) => (
              <div key={group.type} className="bg-surface-container border border-outline-variant rounded-2xl shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.type)}
                  aria-expanded={isGroupOpen(group.type)}
                  className="w-full flex items-center justify-between gap-3 text-left px-6 py-4 border-b border-outline-variant/60 bg-surface-container-low/20 hover:bg-surface-container-high/40 transition-colors"
                >
                  <h4 className="font-bold text-base text-on-surface flex items-center gap-2">
                    <span className={`material-symbols-outlined text-base ${MACHINE_TYPE_STYLES[group.type].text}`}>{group.icon}</span>
                    {group.title}
                  </h4>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded leading-none ${MACHINE_TYPE_STYLES[group.type].badge}`}>{group.rows.length} UNIT MESIN</span>
                    <span className="material-symbols-outlined text-base text-on-surface-variant">{isGroupOpen(group.type) ? 'expand_less' : 'expand_more'}</span>
                  </span>
                </button>

                <div className={`${isGroupOpen(group.type) ? 'block' : 'hidden'} overflow-x-auto custom-scrollbar`}>
                  <table className="w-full border-collapse text-left text-sm text-on-surface min-w-[1360px]">
                    <thead>
                      <tr className="bg-surface-container-high/80 border-b border-outline-variant/60 font-label-mono text-xs text-on-surface-variant uppercase tracking-wider">
                        <th className="px-4 py-3 font-bold">Plant</th>
                        <th className="px-4 py-3 font-bold">Kode</th>
                        <th className="px-4 py-3 font-bold">Nama Mesin</th>
                        <th className="px-4 py-3 font-bold text-center">Status</th>
                        <th className="px-4 py-3 font-bold text-right">Target SPK</th>
                        <th className="px-4 py-3 font-bold text-right">Total Actual Output</th>
                        <th className="px-4 py-3 font-bold text-right">Output Bagus</th>
                        <th className="px-4 py-3 font-bold text-right">Waste</th>
                        <th className="px-4 py-3 font-bold text-right">Waste Runner</th>
                        <th className="px-4 py-3 font-bold text-right">Reject</th>
                        <th className="px-4 py-3 font-bold text-right">Rework</th>
                        <th className="px-4 py-3 font-bold text-right">Total Reject + Waste</th>
                        <th className="px-4 py-3 font-bold text-right">Performance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/40">
                      {group.rows.map((row) => (
                        <tr key={`${row.plant}-${row.name}`} className="hover:bg-surface-container-high/40 transition-colors">
                          <td className="px-4 py-3 font-bold">{row.plant}</td>
                          <td className="px-4 py-3 font-mono">{row.code}</td>
                          <td className="px-4 py-3 font-semibold text-primary">{row.name}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-bold uppercase whitespace-nowrap ${MACHINE_STATUS_STYLES[row.status] || MACHINE_STATUS_STYLES['No Active']}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                              {row.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-on-surface-variant">{row.target}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.actual}</td>
                          <td className={`px-4 py-3 text-right font-mono whitespace-nowrap ${row.performanceValue < 90 ? 'text-red-600 font-bold' : 'text-on-surface font-semibold'}`}>{row.outputGood}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.waste}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.wasteRunner}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.reject}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.rework}</td>
                          <td className={`px-4 py-3 text-right font-mono font-bold ${parseFloat(row.totalLossPct) > 0 ? 'text-red-500' : 'text-on-surface-variant'}`}>{row.totalLossPct}</td>
                          <td className="px-4 py-3 text-right font-mono font-black">{row.performance}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      </>
      ) : null}
    </section>
  );
}
