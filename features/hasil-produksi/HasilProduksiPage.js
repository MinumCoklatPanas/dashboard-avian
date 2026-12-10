'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getHasilProduksiMetrics, getMachineData, getHarianProduksiLineData, periodLabel } from '../../lib/data/hasilProduksi';
import { formatProductionDate, jakartaToday, previousDay, productionMonths, productionWeeks, productionYears } from '../../lib/data/productionPeriods';
import { withUnavailableSelang } from '../../lib/data/productionCategories.mjs';
import AnnualProductionSummary from './AnnualProductionSummary';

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
        </button>

        <div id="hp-filter-options" className="flex flex-wrap items-end gap-3">
          <div id="hp-factory-filter-container" className="flex flex-col gap-1.5 min-w-0">
            <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Pilih Pabrik:</span>
            <div id="hp-factory-buttons" className="flex items-center bg-surface-container-high p-1 rounded-xl border border-outline-variant/60 w-fit">
              {[
                { id: 'all', btnId: 'btn-factory-all', label: 'All', icon: 'domain' },
                { id: 'wotan', btnId: 'btn-factory-wotan', label: 'IPW', icon: 'factory' },
                { id: 'cirebon', btnId: 'btn-factory-cirebon', label: 'IPC', icon: 'domain' },
              ].filter((item) => (item.id === 'all' ? canViewAll && !isPerforma : allowedFactories.includes(item.id))).map((item) => (
                <button key={item.id} id={item.btnId} type="button" onClick={() => setFactory(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold font-label-mono transition-all duration-200 active:scale-95 ${factory === item.id ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest'}`}>
                  <span className="material-symbols-outlined text-sm">{item.icon}</span>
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
              <label className="hp-date-picker-field" id="hp-week-picker-field">
                <span>Minggu:</span>
                <select className="hp-date-select" aria-label="Pilih minggu produksi" value={selectedWeek} onChange={(event) => setSelectedWeek(event.target.value)}>
                  {weeks.map((week) => <option key={week.value} value={week.value}>{week.label}</option>)}
                </select>
              </label>
            )}
            {period === 'monthly' && (
              <label className="hp-date-picker-field" id="hp-month-picker-field">
                <span>Bulan:</span>
                <select className="hp-date-select" aria-label="Pilih bulan produksi" value={selectedMonth.slice(5, 7)} onChange={(event) => setSelectedMonth(`${selectedMonth.slice(0, 4)}-${event.target.value}`)}>
                  {months.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
                </select>
              </label>
            )}
            {(period === 'monthly' || period === 'yearly') && (
              <label className="hp-date-picker-field" id="hp-year-picker-field">
                <span>Tahun:</span>
                <select className="hp-date-select" aria-label="Pilih tahun produksi" value={period === 'yearly' ? selectedYear : selectedMonth.slice(0, 4)} onChange={(event) => {
                  const year = event.target.value;
                  if (period === 'yearly') setSelectedYear(year);
                  else {
                    const month = Math.min(Number(selectedMonth.slice(5, 7)), year === yesterday.slice(0, 4) ? Number(yesterday.slice(5, 7)) : 12);
                    setSelectedMonth(`${year}-${String(month).padStart(2, '0')}`);
                  }
                }}>
                  {(period === 'yearly' ? years : monthlyYears).map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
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
          ].map((option) => (
            <button key={option.key} type="button" className={`hp-dashboard-option flex items-center justify-between rounded-lg px-3 py-3 text-xs font-bold ${produksiSubmenu === option.key ? 'is-active' : 'text-on-surface-variant'}`} onClick={() => { onChangeProduksiSubmenu?.(option.key); setHpDashboardOpen(false); }}>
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
            return (
          <article key={card.title} className="hp-parameter-card bg-surface-container border border-outline-variant p-6 rounded-2xl transition-all shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-outline-variant/60">
                <h3 className="font-headline-md text-xl font-black text-on-surface tracking-tight">{card.title.replace(/^Hasil Produksi\s+/i, '')}</h3>
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-bold font-mono border shadow-sm ${card.unavailable ? 'bg-slate-500/10 text-slate-500 border-slate-500/30' : isMet ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30' : 'bg-red-500/15 text-red-600 border-red-500/30'}`}>
                  {!card.unavailable && <span className="material-symbols-outlined text-sm">{isMet ? 'trending_up' : 'trending_down'}</span>} {card.pct}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3.5 mt-5">
                <div className="bg-surface-container-high/70 border border-outline-variant/60 rounded-xl p-3.5">
                  <span className="text-xs font-label-mono uppercase tracking-wider font-extrabold text-on-surface-variant">Target</span>
                  <h4 className="font-display-lg text-xl lg:text-2xl font-black text-on-surface">{card.target}</h4>
                  <div className="mt-3 pt-2 border-t border-outline-variant/30 flex flex-col gap-0.5 text-xs">
                    <span className="text-on-surface-variant font-medium">Rata-rata/{averageUnit}:</span>
                    <span className="font-mono font-bold text-on-surface">{average?.target == null ? '—' : `${formatTon(average.target)} Ton/${averageUnit}`}</span>
                  </div>
                </div>
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-3.5">
                  <span className="text-xs font-label-mono uppercase tracking-wider font-extrabold text-primary">Aktual</span>
                  <h4 className="font-display-lg text-xl lg:text-2xl font-black text-primary">{card.actual}</h4>
                  <div className="mt-3 pt-2 border-t border-primary/15 flex flex-col gap-0.5 text-xs">
                    <span className="text-on-surface-variant font-medium">Rata-rata/{averageUnit}:</span>
                    <span className="font-mono font-bold text-primary">{average?.actual == null ? '—' : `${formatTon(average.actual)} Ton/${averageUnit}`}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-5 pt-3.5 border-t border-outline-variant/40">
              <div className="flex justify-between items-center text-xs font-mono mb-2">
                <span className="text-on-surface-variant font-bold">Realisasi Target</span>
                <span className={`font-black ${card.unavailable ? 'text-slate-500' : card.gap.startsWith('+') ? 'text-emerald-600' : 'text-red-600'}`}>Selisih: {card.gap}</span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-3 overflow-hidden p-0.5 border border-outline-variant/40">
                <div className={`${isMet ? 'bg-emerald-500' : 'bg-red-500'} h-2 rounded-full transition-all duration-500 shadow-sm`} style={{ width: `${card.unavailable ? 0 : Math.min(pctVal, 100)}%` }} />
              </div>
              {card.unavailable && <p className="mt-2 text-xs font-semibold text-on-surface-variant">Data Selang belum tersedia untuk IPW.</p>}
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
                  <table id={`${tablePrefix}-${tableSuffix}-table`} className="hp-fixed-family-table w-full border-collapse text-[16px] text-on-surface" style={{ '--hp-numeric-cols': columns.length + 3 }}>
                    <colgroup>
                      <col />
                      {Array.from({ length: columns.length + 3 }, (_, index) => <col key={index} />)}
                    </colgroup>
                    <thead>
                      <tr className="bg-surface-container-high/80 border-b border-outline-variant/60 font-label-mono text-xs text-on-surface-variant uppercase tracking-wider">
                        <th rowSpan={2} className="px-4 py-3 font-bold text-left sticky left-0 z-10 bg-surface-container-high/80 min-w-[240px]">Lini &amp; Product Family</th>
                        <th colSpan={3} className="px-3 py-3 font-bold text-center whitespace-nowrap min-w-[300px] border-l border-outline-variant/30">Hasil Produksi Bulanan (Ton/{isYearly ? 'Bulan' : 'Hari'})</th>
                        {columns.map((col) => (
                          <th rowSpan={2} key={`${cfg.key}-${col.key}-col`} className="px-3 py-3 font-bold text-center whitespace-nowrap min-w-[96px] border-l border-outline-variant/30">
                            {col.label}
                          </th>
                        ))}
                      </tr>
                      <tr className="bg-surface-container-low/70 border-b border-outline-variant/60 font-label-mono text-[16px] text-on-surface-variant uppercase tracking-wider">
                        <th className="px-2 py-2 font-bold text-center border-l border-outline-variant/30 whitespace-nowrap min-w-[100px] text-[11px]">Target Pabrik</th>
                        <th className="px-2 py-2 font-bold text-center border-l border-outline-variant/30 whitespace-nowrap min-w-[100px] text-[11px]">Aktual</th>
                        <th className="px-2 py-2 font-bold text-center border-l border-outline-variant/30 whitespace-nowrap min-w-[100px] text-[11px]">% Pencapaian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/30">
                      {rows.map((line) => (
                        <tr key={`${cfg.key}-${line.key}`} className={`hover:bg-surface-container-high/25 transition-colors ${line.isTotal ? 'bg-surface-container-high' : ''}`}>
                          <td className={`px-4 py-3 sticky left-0 z-[1] bg-surface ${line.isTotal ? 'font-black uppercase text-on-surface' : 'font-bold text-on-surface-variant'}`}>
                            {line.label}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold border-l border-outline-variant/20">
                            {formatTon(line.monthly.target)}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-black border-l border-outline-variant/20">
                            {formatTon(line.monthly.actual)}
                          </td>
                          <td className={`px-3 py-3 text-center font-mono font-black border-l border-outline-variant/20 ${line.monthly.pct >= 100 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {line.monthly.pct.toFixed(1)}%
                          </td>
                          {line.cells.map((cell) => (
                            <td key={`${cfg.key}-${line.key}-${cell.key}`} className="px-3 py-3 text-center border-l border-outline-variant/20">
                              {cell.actual === 0 ? (
                                <span className="text-on-surface-variant opacity-40 font-mono">0</span>
                              ) : (
                                <span className={`font-mono font-bold whitespace-nowrap ${cell.met ? 'text-on-surface' : 'text-red-600'}`}>
                                  {formatTon(cell.actual)}
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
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

          <div className={`grid grid-cols-1 ${performaCards.length > 2 ? 'xl:grid-cols-3' : 'xl:grid-cols-2'} gap-5`}>
            {performaCards.map((card) => (
              <article key={card.type} className="bg-surface-container border border-outline-variant rounded-2xl p-4 sm:p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-on-surface-variant text-base">{card.icon}</span>
                    <h4 className="text-on-surface font-black tracking-wide text-xl leading-none">{card.title}</h4>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-xs font-black">{card.unavailable ? '— Mesin' : `${card.total} Mesin`}</span>
                </div>

                {card.unavailable ? <p className="mt-6 border-t border-outline-variant/40 pt-3 text-xs font-semibold text-on-surface-variant">Data Selang belum tersedia untuk IPW.</p> : <>
                <div className="mt-6 border-t border-outline-variant/40 pt-3">
                  <p className="text-xs font-black text-on-surface-variant uppercase">{card.statusLabel}:</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[
                      { key: 'Running', cls: 'bg-emerald-500/12 text-emerald-600 border-emerald-500/30', dot: 'bg-emerald-500' },
                      { key: 'Overhaul', cls: 'bg-amber-500/12 text-amber-600 border-amber-500/30', dot: 'bg-amber-500' },
                      { key: 'Repair Internal', cls: 'bg-orange-500/12 text-orange-600 border-orange-500/30', dot: 'bg-orange-500' },
                      { key: 'Repair External', cls: 'bg-red-500/12 text-red-600 border-red-500/30', dot: 'bg-red-500' },
                      { key: 'No Order', cls: 'bg-slate-500/12 text-slate-600 border-slate-500/30', dot: 'bg-slate-500' },
                      { key: 'No Active', cls: 'bg-slate-500/12 text-slate-600 border-slate-500/30', dot: 'bg-slate-500' },
                      { key: 'Chrome', cls: 'bg-indigo-500/12 text-indigo-600 border-indigo-500/30', dot: 'bg-indigo-500' },
                    ].map((st) => (
                      <span key={`${card.type}-${st.key}`} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-black uppercase ${st.cls}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        {st.key}: {card.statusCounts[st.key]}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 border-t border-outline-variant/40 pt-3">
                  <p className="text-xs font-black text-on-surface-variant uppercase">PERFORMANCE:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                    <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-2">
                      <p className="text-[10px] font-black text-red-600">&lt; 60%</p>
                      <p className="text-3xl font-black text-red-600">{card.perfLt60} Mesin</p>
                    </div>
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2">
                      <p className="text-[10px] font-black text-amber-600">60-80%</p>
                      <p className="text-3xl font-black text-amber-600">{card.perf60to80} Mesin</p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
                      <p className="text-[10px] font-black text-emerald-600">&gt;= 80%</p>
                      <p className="text-3xl font-black text-emerald-600">{card.perfGe80} Mesin</p>
                    </div>
                  </div>
                </div>
                </>}
              </article>
            ))}
          </div>
        </div>

        <div className="space-y-6 pt-1">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface-container border border-outline-variant px-6 py-4 rounded-2xl shadow-sm">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-2xl font-bold">settings_input_component</span>
              <div>
                <h3 className="font-headline-md text-lg font-bold text-on-surface">Rincian Performa Mesin</h3>
              </div>
            </div>
          </div>

          <div className="space-y-5">
            {groupedMachineDetails.map((group) => (
              <div key={group.type} className="space-y-2">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.type)}
                  className="w-full flex items-center justify-between text-left px-3 py-2 rounded-lg bg-surface-container-high/50 border border-outline-variant/40 hover:bg-surface-container-high transition-colors"
                >
                  <h4 className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-2 font-label-mono">
                    <span className="material-symbols-outlined text-base">{group.icon}</span>
                    {group.title} ({group.rows.length} Mesin)
                  </h4>
                  <span className="material-symbols-outlined text-on-surface-variant">{isGroupOpen(group.type) ? 'expand_less' : 'expand_more'}</span>
                </button>

                <div className={`${isGroupOpen(group.type) ? 'block' : 'hidden'} overflow-x-auto custom-scrollbar border border-outline-variant/50 rounded-xl bg-surface-container`}>
                  <table className="w-full border-collapse text-left text-sm text-on-surface min-w-[1360px]">
                    <thead>
                      <tr className="bg-surface-container-high/80 border-b border-outline-variant/60 font-label-mono text-xs text-on-surface-variant uppercase tracking-wider">
                        <th className="px-4 py-3 font-bold">Plant</th>
                        <th className="px-4 py-3 font-bold">Kode</th>
                        <th className="px-4 py-3 font-bold">Nama Mesin</th>
                        <th className="px-4 py-3 font-bold">Status</th>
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
                    <tbody className="divide-y divide-outline-variant/30">
                      {group.rows.map((row) => (
                        <tr key={`${row.plant}-${row.name}`} className="hover:bg-surface-container-high/35 transition-colors">
                          <td className="px-4 py-3 font-bold">{row.plant}</td>
                          <td className="px-4 py-3 font-mono">{row.code}</td>
                          <td className="px-4 py-3">{row.name}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2.5 py-0.5 rounded text-[11px] font-black border uppercase ${
                              row.status === 'Running' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-error/10 text-error border-error/20'
                            }`}>
                              {row.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono">{row.target}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.actual}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.outputGood}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.waste}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.wasteRunner}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.reject}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.rework}</td>
                          <td className="px-4 py-3 text-right font-mono">{row.totalLossPct}</td>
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
