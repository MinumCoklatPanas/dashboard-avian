'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getBackorderLineData, getBackorderSummary } from '../../lib/data/backorderSummary.mjs';
import { formatProductionDate, productionMonths, productionYears } from '../../lib/data/productionPeriods';
import { jakartaBackorderToday } from '../../lib/data/backorderPeriods.mjs';
import BackorderFamilyView from './BackorderFamilyView';

function plantQueryValue(plant) {
  if (plant === 'Wotan') return 'wotan';
  if (plant === 'Cirebon') return 'cirebon';
  return 'all';
}

function sumMouldCounts(items, key) {
  const values = items.map((item) => item[key]).filter((value) => typeof value === 'number');
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) : null;
}

function MouldFraction({ total, prod }) {
  if (typeof total !== 'number' && typeof prod !== 'number') return '-';
  return (
    <span className="whitespace-nowrap">
      {typeof total === 'number' ? total : '-'}/{typeof prod === 'number' ? prod : '-'}
    </span>
  );
}

const recommendationStatuses = {
  REPAIR: {
    label: 'REPAIR',
    badge: 'bg-red-500 text-white border-red-600',
    card: 'border-2 border-red-400 bg-red-500/15',
  },
  IN_USE: {
    label: 'PRODUKSI ITEM LAIN',
    badge: 'bg-yellow-400 text-yellow-950 border-yellow-500',
    card: 'border-2 border-yellow-400 bg-yellow-500/15',
  },
  IDLE: {
    label: 'TIDAK PRODUKSI',
    badge: 'bg-white text-slate-700 border-slate-300',
    card: 'border-2 border-slate-200 bg-white',
  },
};

export default function BackorderPage({ allowedFactories }) {
  const plantOptions = ['all', 'Wotan', 'Cirebon'].filter((p) => (
    p === 'all' ? allowedFactories.length > 1 : allowedFactories.includes(plantQueryValue(p))
  ));
  const [plant, setPlant] = useState(allowedFactories.includes('wotan') ? 'Wotan' : 'Cirebon');
  const [today, setToday] = useState('');
  const [period, setPeriod] = useState('');
  const [dataDate, setDataDate] = useState('');
  const [line, setLine] = useState('pipa');
  const showMouldColumn = line === 'fitting';
  const [velocity, setVelocity] = useState('all');
  const [boFiltersExpanded, setBoFiltersExpanded] = useState(false);
  const [boDashboardOpen, setBoDashboardOpen] = useState(false);
  const [boView, setBoView] = useState('summary');
  const isFamilyView = boView === 'family';
  const [dashboardMenuPosition, setDashboardMenuPosition] = useState({});
  const dashboardTriggerRef = useRef(null);
  const [boRecommendationFocused, setBoRecommendationFocused] = useState(false);
  const [boOthersExpanded, setBoOthersExpanded] = useState(false);
  const [backOrderRows, setBackOrderRows] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [backOrderError, setBackOrderError] = useState('');

  const [selectedRecommendationId, setSelectedRecommendationId] = useState(null);

  useEffect(() => {
    const date = jakartaBackorderToday();
    setToday(date);
    setPeriod(date.slice(0, 7));
  }, []);

  useEffect(() => {
    const htmlEl = document.documentElement;
    const bodyEl = document.body;

    if (boDashboardOpen) {
      htmlEl.classList.add('bo-dashboard-open');
      bodyEl.classList.add('bo-dashboard-open');
    } else {
      htmlEl.classList.remove('bo-dashboard-open');
      bodyEl.classList.remove('bo-dashboard-open');
    }

    return () => {
      htmlEl.classList.remove('bo-dashboard-open');
      bodyEl.classList.remove('bo-dashboard-open');
    };
  }, [boDashboardOpen]);

  useEffect(() => {
    if (!boDashboardOpen) return;

    const updatePosition = () => {
      const rect = dashboardTriggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const menuWidth = Math.min(300, window.innerWidth - 16);
      setDashboardMenuPosition({
        top: rect.bottom + 8,
        left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [boDashboardOpen]);

  const isMobileViewport = () => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 767px)').matches;
  };

  const focusRecommendationSection = () => {
    if (!isMobileViewport()) return;
    setBoFiltersExpanded(false);
    setBoRecommendationFocused(true);

    requestAnimationFrame(() => {
      document.getElementById('bo-recommendation-card')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const handleTopSkuRowClick = (skuId) => {
    setSelectedRecommendationId(skuId);
    focusRecommendationSection();
  };

  // Like the legacy dashboard, the family view starts from all plants and every SKU status.
  const handleBoViewChange = (view) => {
    setBoDashboardOpen(false);
    setBoFiltersExpanded(false);
    if (view === boView) return;
    setBoView(view);
    if (view === 'family') {
      setVelocity('all');
      if (plantOptions.includes('all')) setPlant('all');
    }
  };

  const toggleBoOthers = () => {
    setBoOthersExpanded((prev) => !prev);
  };

  const handleBackToList = () => {
    setBoRecommendationFocused(false);
    requestAnimationFrame(() => {
      document.getElementById('bo-ranking-card')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  useEffect(() => {
    if (!period) return;
    let isCancelled = false;

    async function loadBackOrderData() {
      setIsLoadingData(true);
      setBackOrderError('');

      try {
        const plantValue = plantQueryValue(plant);
        const response = await fetch(`/api/backorder?plant=${plantValue}&period=${period}`, {
          method: 'GET',
          cache: 'no-store',
        });

        const payload = await response.json();

        if (!response.ok) {
          const message = payload?.message || payload?.error || 'Failed to load Back Order data.';
          throw new Error(message);
        }

        if (!isCancelled) {
          setBackOrderRows(Array.isArray(payload?.items) ? payload.items : []);
          setDataDate(payload?.date || '');
          setSelectedRecommendationId(null);
        }
      } catch (error) {
        if (!isCancelled) {
          setBackOrderRows([]);
          setDataDate('');
          setBackOrderError(error instanceof Error ? error.message : 'Failed to load Back Order data.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingData(false);
        }
      }
    }

    loadBackOrderData();

    return () => {
      isCancelled = true;
    };
  }, [plant, period]);

  const months = useMemo(() => today && period ? productionMonths(period.slice(0, 4), today) : [], [period, today]);
  const years = useMemo(() => today ? productionYears(today) : [], [today]);

  const lineOptions = useMemo(() => {
    const order = ['pipa', 'fitting', 'selang'];
    const availableLines = backOrderRows.map((item) => item.line).filter(Boolean);
    const dynamicLines = Array.from(new Set([...availableLines, ...(availableLines.length ? [] : ['pipa']), 'selang']));
    dynamicLines.sort((a, b) => {
      const aIndex = order.indexOf(a);
      const bIndex = order.indexOf(b);
      if (aIndex === -1 && bIndex === -1) return a.localeCompare(b);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });

    return ['all', ...dynamicLines.filter((item) => item !== 'all')];
  }, [backOrderRows]);

  useEffect(() => {
    if (!lineOptions.includes(line)) {
      setLine(lineOptions[0]);
    }
  }, [lineOptions, line]);

  const activeLineData = useMemo(() => {
    return getBackorderLineData(backOrderRows, line);
  }, [backOrderRows, line]);

  // The family view always covers every product line.
  const scopeRows = isFamilyView ? backOrderRows : activeLineData;

  const velocityFilteredLineData = useMemo(() => {
    return scopeRows
      .filter((item) => (velocity === 'all' ? true : item.velocity === velocity))
      .sort((a, b) => b.boTon - a.boTon);
  }, [scopeRows, velocity]);

  const velocityOptions = useMemo(() => {
    const unique = Array.from(new Set(scopeRows.map((item) => item.velocity).filter(Boolean)));
    return ['all', ...unique];
  }, [scopeRows]);

  useEffect(() => {
    if (!velocityOptions.includes(velocity)) setVelocity('all');
  }, [velocityOptions, velocity]);

  const { total: totalTon, cards: volumeCards } = useMemo(
    () => getBackorderSummary(backOrderRows, velocity, line),
    [backOrderRows, velocity, line],
  );

  const sortedTopRanking = useMemo(() => [...velocityFilteredLineData].sort((a, b) => b.boTon - a.boTon), [velocityFilteredLineData]);
  const rankingTopItems = useMemo(() => sortedTopRanking.slice(0, 10), [sortedTopRanking]);
  const rankingOthersItems = useMemo(() => sortedTopRanking.slice(10), [sortedTopRanking]);
  const rankingExpandedItems = useMemo(() => (boOthersExpanded ? sortedTopRanking.slice(10) : []), [boOthersExpanded, sortedTopRanking]);

  const selectedSku = useMemo(() => {
    if (!sortedTopRanking.length) return null;
    return sortedTopRanking.find((item) => item.id === selectedRecommendationId) || sortedTopRanking[0];
  }, [sortedTopRanking, selectedRecommendationId]);

  // Fitting is allocated per mould; the other product lines per machine.
  const allocationUnit = (selectedSku?.line ?? line) === 'fitting' ? 'Mould' : 'Mesin';

  const runningMachines = useMemo(() => {
    if (!selectedSku) return [];
    if (!Array.isArray(selectedSku.runningMachines)) return [];

    return selectedSku.runningMachines.map((machine, index) => ({
      name: machine.machine || `Machine-${index + 1}`,
      output: typeof machine.prodTon === 'number' ? machine.prodTon : 0,
      performance: typeof machine.performance === 'number' ? machine.performance : null,
    }));
  }, [selectedSku]);

  const recommendationOptions = useMemo(() => {
    if (!selectedSku) return [];
    return Array.isArray(selectedSku.recommendedMachines) ? selectedSku.recommendedMachines : [];
  }, [selectedSku]);

  const isCurrentPeriod = useMemo(() => {
    if (!period || !today) return false;
    return period === today.slice(0, 7);
  }, [period, today]);

  useEffect(() => {
    setBoOthersExpanded(false);
  }, [plant, line, velocity, period]);

  return (
    <section id="panel-backorder" className={`panel-transition space-y-gutter-lg ${boRecommendationFocused ? 'bo-recommendation-focused' : ''}`}>
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-3 border-b border-outline-variant/40">
        <div>
          <div className="flex items-center gap-3">
            <div>
              <h2 className="font-headline-lg text-2xl lg:text-3xl font-black text-on-surface">Manajemen Back Order (BO) Pabrik</h2>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 select-none lg:self-center">
          <div className="bg-surface-container-high border border-outline-variant rounded-xl px-3 py-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[13px]">calendar_month</span>
            <span className="font-label-mono text-on-surface-variant text-[10px] uppercase">Last Update:</span>
            <span className="font-label-mono text-on-surface font-bold text-xs">{dataDate ? formatProductionDate(dataDate) : '—'}</span>
          </div>
        </div>
      </div>

      <div className={`bo-filter-panel bg-surface-container border border-outline-variant rounded-2xl shadow-sm ${boFiltersExpanded ? 'bo-filters-expanded' : ''}`}>
        <button
          id="bo-filter-toggle"
          type="button"
          aria-controls="bo-filter-options"
          aria-expanded={boFiltersExpanded}
          className="hidden"
          onClick={() => setBoFiltersExpanded((prev) => !prev)}
        >
          <span id="bo-filter-toggle-icon" className="material-symbols-outlined text-sm">tune</span>
          <span id="bo-filter-toggle-label">Filter BO</span>
        </button>

        <div id="bo-filter-options">
          <div className="flex flex-wrap items-end gap-4 lg:gap-6">
            <div className="flex flex-col space-y-1.5">
              <span className="text-[10px] text-on-surface-variant uppercase tracking-wider font-label-mono block font-black">Pilih Pabrik:</span>
              <div className="flex flex-wrap bg-surface-container-high p-1 rounded-xl border border-outline-variant/60 w-fit">
                {plantOptions.map((p) => (
              <button
                key={p}
                onClick={() => {
                  setPlant(p);
                  setSelectedRecommendationId(null);
                }}
                id={`btn-bo-plant-${String(p).toLowerCase()}-tab`}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-black font-label-mono transition-all duration-200 active:scale-95 ${
                  plant === p ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest'
                }`}
              >
                <span className="material-symbols-outlined text-[13px]">{p === 'all' ? 'domain' : 'factory'}</span>
                {p === 'all' ? 'All' : p === 'Wotan' ? 'IPW' : 'IPC'}
              </button>
            ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Pilih Lini Produk:</span>
              <div id="bo-line-tabs-container" className="flex flex-wrap items-center gap-1 bg-surface-container-high p-1 rounded-xl border border-outline-variant/60 w-fit">
              {lineOptions.map((l) => (
                <button
                  key={l}
                  disabled={isFamilyView}
                  aria-disabled={isFamilyView}
                  title={isFamilyView ? 'Tersedia pada BO Summary' : undefined}
                  onClick={() => {
                    setLine(l);
                    setSelectedRecommendationId(null);
                  }}
                  className={`justify-center px-3 py-1.5 rounded-lg text-[11px] font-black transition-all active:scale-95 flex items-center gap-1 ${
                    line === l ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">{l === 'all' ? 'domain' : l === 'pipa' ? 'precision_manufacturing' : l === 'fitting' ? 'grid_view' : 'water'}</span>
                  {l.charAt(0).toUpperCase() + l.slice(1)}
                </button>
              ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="bo-velocity-select" className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Tipe SKU:</label>
              <select
                id="bo-velocity-select"
                value={velocity}
                onChange={(event) => setVelocity(event.target.value)}
              >
                {velocityOptions.map((optionId) => (
                  <option key={optionId} value={optionId}>
                    {optionId === 'all' ? 'Semua' : optionId}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="bo-month-select" className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Bulan:</label>
              <select id="bo-month-select" value={period.slice(5, 7)} disabled={!period} onChange={(event) => setPeriod(`${period.slice(0, 4)}-${event.target.value}`)}>
                {months.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="bo-year-select" className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Tahun:</label>
              <select id="bo-year-select" value={period.slice(0, 4)} disabled={!period} onChange={(event) => {
                const year = event.target.value;
                const month = Math.min(Number(period.slice(5, 7)), year === today.slice(0, 4) ? Number(today.slice(5, 7)) : 12);
                setPeriod(`${year}-${String(month).padStart(2, '0')}`);
              }}>
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Family Produk:</span>
              <div id="bo-family-tabs-container" className="flex flex-wrap items-center gap-1 bg-surface-container-high p-1 rounded-xl border border-outline-variant/60 w-fit">
                <span className="px-3 py-1.5 rounded-lg text-[11px] font-black font-label-mono text-on-surface-variant bg-surface-container-highest">
                  All
                </span>
              </div>
            </div>
          </div>
        </div>

        <div id="bo-dashboard-picker">
          <button
            id="bo-dashboard-trigger"
            ref={dashboardTriggerRef}
            type="button"
            aria-controls="bo-dashboard-overlay"
            aria-expanded={boDashboardOpen}
            onClick={() => setBoDashboardOpen(true)}
          >
            <span className="material-symbols-outlined text-sm">layers</span>
            <span id="bo-dashboard-trigger-desktop">{isFamilyView ? 'Operasional BO: BO Family & Tipe SKU' : 'Operasional BO: BO Summary'}</span>
            <span id="bo-dashboard-trigger-mobile">{isFamilyView ? 'BO Family & Tipe SKU' : 'Dashboard BO'}</span>
            <span className="material-symbols-outlined text-sm">expand_more</span>
          </button>
        </div>
      </div>

      {boDashboardOpen && createPortal(<div
        id="bo-dashboard-overlay"
        aria-hidden={!boDashboardOpen}
        className={boDashboardOpen ? 'is-open' : ''}
        onClick={() => setBoDashboardOpen(false)}
      >
        <div id="bo-dashboard-menu" role="dialog" aria-label="Pilih dashboard Back Order" style={dashboardMenuPosition} onClick={(event) => event.stopPropagation()}>
          <div id="bo-dashboard-menu-header" className="px-2 py-2 border-b border-outline-variant/50">
            <span className="text-xs font-black text-on-surface uppercase">Operasional Back Order</span>
            <button
              id="bo-dashboard-sheet-close"
              type="button"
              aria-label="Tutup pilihan dashboard"
              className="material-symbols-outlined text-on-surface-variant"
              onClick={() => setBoDashboardOpen(false)}
            >
              close
            </button>
          </div>
          {[
            { key: 'summary', label: 'BO Summary' },
            { key: 'family', label: 'BO Family & Tipe SKU' },
          ].map((option, index) => {
            const active = boView === option.key;
            return (
              <button
                key={option.key}
                type="button"
                id={`bo-view-${option.key}`}
                aria-pressed={active}
                className={`bo-dashboard-option flex items-center justify-between rounded-lg px-3 py-3 text-xs ${index === 0 ? 'mt-2' : ''} ${active ? 'bg-[#e2f2f4] text-[#2b6d7a] font-black' : 'font-bold text-on-surface-variant'}`}
                onClick={() => handleBoViewChange(option.key)}
              >
                <span>{index + 1} &nbsp; {option.label}</span>
                <span className="material-symbols-outlined text-sm">{active ? 'check' : ''}</span>
              </button>
            );
          })}
        </div>
      </div>, document.body)}

      {isLoadingData ? (
        <div className="bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-sm font-bold text-on-surface-variant">
          Memuat data Back Order dari backend...
        </div>
      ) : null}

      {backOrderError ? (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm font-bold text-red-700">
          Gagal memuat data Back Order: {backOrderError}
        </div>
      ) : null}

      {isFamilyView ? (
        <BackorderFamilyView rows={velocityFilteredLineData} plant={plant} />
      ) : (<>
      <div
        id="bo-active-cards-grid"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-card-gap"
      >
        <article className="bg-surface-container border-2 border-slate-500/30 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-1.5 pb-3 border-b border-outline-variant/60 text-xs font-black text-slate-600 uppercase font-label-mono">
            <span className="material-symbols-outlined text-base">pending_actions</span>
            Total Back Order ({line === 'all' ? 'All' : line.charAt(0).toUpperCase() + line.slice(1)})
          </div>
          <div className="mt-4">
            <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider block mb-1">Volume Back Order:</span>
            <h4 id="bo-total-overview-val" className="text-2xl lg:text-3xl font-black font-mono text-on-surface tracking-tight">{totalTon.toFixed(2)} Ton</h4>
          </div>
        </article>

        {volumeCards.map((card) => {
          return (
            <article key={card.key} className="bg-surface-container border-2 border-slate-500/30 p-5 rounded-2xl shadow-sm transition-all duration-300 hover:scale-[1.02] flex flex-col justify-between">
              <div className="flex items-center justify-between pb-3 border-b border-outline-variant/60">
                <span className="text-xs font-black text-slate-600 uppercase font-label-mono flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base">{card.icon}</span>
                  {card.title}
                </span>
              </div>
              <div className="mt-4">
                <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-wider block mb-1">Volume Back Order:</span>
                <h4 className="text-2xl lg:text-3xl font-black font-mono text-on-surface tracking-tight">{card.value.toFixed(2)} Ton</h4>
              </div>
            </article>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-card-gap">
        <div id="bo-ranking-card" className="bg-surface-container border border-outline-variant p-4 rounded-2xl shadow-sm flex flex-col space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-outline-variant/60 gap-3">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-red-600 text-lg font-black bg-red-500/10 p-1.5 rounded-lg">format_list_numbered</span>
              <h4 className="font-black text-sm lg:text-base text-on-surface uppercase tracking-wide">Top Back Order SKU</h4>
            </div>
            <span id="bo-ranking-today" className="self-end sm:self-auto text-[10px] font-semibold text-on-surface-variant font-label-mono">{dataDate ? formatProductionDate(dataDate) : '—'}</span>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className={`w-full text-left text-xs font-semibold min-w-0 ${showMouldColumn ? 'bo-has-mould-column' : ''}`}>
              <thead>
                <tr className="text-primary font-label-mono font-black uppercase border-b border-outline-variant/40 text-[10px] tracking-wider">
                  <th className="pb-2 w-8 text-center" aria-label="Urutan"></th>
                  <th className="pb-2">SKU / Produk</th>
                  <th className="pb-2 text-center"><span className="block">Family Produk /</span><span className="block">Status SKU /</span><span className="block">Lokasi</span></th>
                  <th className="pb-2 text-right"><span className="block">Total BO</span><span className="block">(Ton)</span></th>
                  <th className="pb-2 text-right"><span className="block">Sisa BO</span><span className="block">(Ton)</span></th>
                  {showMouldColumn ? (
                    <th className="pb-2 text-center"><span className="block">Total/Prod</span><span className="block">Mould</span></th>
                  ) : null}
                </tr>
              </thead>
              <tbody id="bo-top10-tbody" className="divide-y divide-outline-variant/30 font-medium">
                {rankingTopItems.map((item, idx) => {
                  const velocityLabel = item.velocity || '-';
                  const remainingTon = typeof item.remainingBoTon === 'number' ? item.remainingBoTon : item.boTon;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => handleTopSkuRowClick(item.id)}
                      aria-current={selectedSku?.id === item.id ? 'true' : undefined}
                      className={`hover:bg-surface-container-high/40 transition-colors cursor-pointer ${selectedSku?.id === item.id ? 'bg-primary/10' : ''}`}
                    >
                      <td className="py-3 text-center font-mono font-black text-primary">
                        {idx < 10 ? idx + 1 : '↳'}
                      </td>
                      <td className="py-3">
                        <div className="flex flex-col">
                          <span className="font-extrabold text-on-surface text-sm lg:text-base leading-tight">{item.desc}</span>
                          <span className="text-[10px] text-on-surface-variant font-bold">{item.itemNo || '-'}</span>
                        </div>
                      </td>
                      <td className="py-3 text-center text-on-surface-variant">
                        <div className="bo-family-status-location">
                          <div>
                            <span className="bo-mobile-label">Family Produk</span>
                            <span className="bo-mobile-value">{item.category}</span>
                          </div>
                          <div>
                            <span className="bo-mobile-label">Status SKU</span>
                            <span className="bo-mobile-value">{velocityLabel}</span>
                          </div>
                          <div>
                            <span className="bo-mobile-label">Lokasi</span>
                            <span className="bo-mobile-value">{item.plant}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono text-on-surface text-sm lg:text-base" data-mobile-label="Total BO (Ton)">
                        <div className="flex flex-col items-end">
                          <span className="bo-total-value font-black text-red-600">{item.boTon.toFixed(2)}</span>
                          <span className="text-[10px] font-bold text-on-surface-variant">(BO)</span>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono font-black text-sm text-on-surface" data-mobile-label="Sisa BO (Ton)" title="Sisa BO = BO - Σ ProdTon mesin berjalan untuk ItemNo terkait">
                        {remainingTon.toFixed(2)}
                      </td>
                      {showMouldColumn ? (
                        <td className="py-3 text-center font-mono font-black text-sm text-on-surface" data-mobile-label="Total/Prod Mould">
                          <MouldFraction total={item.mouldTotal} prod={item.mouldProd} />
                        </td>
                      ) : null}
                    </tr>
                  );
                })}

                {rankingOthersItems.length > 0 ? (
                  <tr
                    role="button"
                    tabIndex={0}
                    aria-expanded={boOthersExpanded}
                    onClick={toggleBoOthers}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        toggleBoOthers();
                      }
                    }}
                    className="bg-surface-container-high/60 border-b border-outline-variant/30 cursor-pointer hover:bg-primary/10"
                  >
                    <td className="py-3 text-center font-mono font-black text-primary">11</td>
                    <td className="py-3 font-black text-on-surface">
                      Others <span className="text-xs font-semibold text-on-surface-variant">({rankingOthersItems.length} SKU) {boOthersExpanded ? 'Tutup' : 'Semua'}</span>
                    </td>
                    <td className="py-3 text-center text-on-surface-variant"><span className="bo-mobile-value">Campuran</span></td>
                    <td className="py-3 text-right font-mono text-on-surface" data-mobile-label="Total BO (Ton)">
                      <div className="flex flex-col items-end">
                        <span className="bo-total-value font-black text-red-600">{rankingOthersItems.reduce((sum, row) => sum + row.boTon, 0).toFixed(2)}</span>
                        <span className="text-[10px] font-bold text-on-surface-variant">(—)</span>
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono font-black text-on-surface" data-mobile-label="Sisa BO (Ton)" title="Sisa BO = BO - Σ ProdTon mesin berjalan untuk ItemNo terkait">
                      {rankingOthersItems.reduce((sum, row) => sum + (typeof row.remainingBoTon === 'number' ? row.remainingBoTon : row.boTon), 0).toFixed(2)}
                    </td>
                    {showMouldColumn ? (
                      <td className="py-3 text-center font-mono font-black text-on-surface" data-mobile-label="Total/Prod Mould">
                        <MouldFraction
                          total={sumMouldCounts(rankingOthersItems, 'mouldTotal')}
                          prod={sumMouldCounts(rankingOthersItems, 'mouldProd')}
                        />
                      </td>
                    ) : null}
                  </tr>
                ) : null}

                {rankingExpandedItems.map((item) => {
                  const velocityLabel = item.velocity || '-';
                  const remainingTon = typeof item.remainingBoTon === 'number' ? item.remainingBoTon : item.boTon;

                  return (
                    <tr
                      key={`others-${item.id}`}
                      onClick={() => handleTopSkuRowClick(item.id)}
                      aria-current={selectedSku?.id === item.id ? 'true' : undefined}
                      className={`hover:bg-surface-container-high/40 transition-colors cursor-pointer ${selectedSku?.id === item.id ? 'bg-primary/10' : ''}`}
                    >
                      <td className="py-3 text-center font-mono font-black text-primary">↳</td>
                      <td className="py-3">
                        <div className="flex flex-col">
                          <span className="font-extrabold text-on-surface text-sm lg:text-base leading-tight">{item.desc}</span>
                          <span className="text-[10px] text-on-surface-variant font-bold">{item.itemNo || '-'}</span>
                        </div>
                      </td>
                      <td className="py-3 text-center text-on-surface-variant">
                        <div className="bo-family-status-location">
                          <div>
                            <span className="bo-mobile-label">Family Produk</span>
                            <span className="bo-mobile-value">{item.category}</span>
                          </div>
                          <div>
                            <span className="bo-mobile-label">Status SKU</span>
                            <span className="bo-mobile-value">{velocityLabel}</span>
                          </div>
                          <div>
                            <span className="bo-mobile-label">Lokasi</span>
                            <span className="bo-mobile-value">{item.plant}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono text-on-surface text-sm lg:text-base" data-mobile-label="Total BO (Ton)">
                        <div className="flex flex-col items-end">
                          <span className="bo-total-value font-black text-red-600">{item.boTon.toFixed(2)}</span>
                          <span className="text-[10px] font-bold text-on-surface-variant">(BO)</span>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono font-black text-sm text-on-surface" data-mobile-label="Sisa BO (Ton)" title="Sisa BO = BO - Σ ProdTon mesin berjalan untuk ItemNo terkait">
                        {remainingTon.toFixed(2)}
                      </td>
                      {showMouldColumn ? (
                        <td className="py-3 text-center font-mono font-black text-sm text-on-surface" data-mobile-label="Total/Prod Mould">
                          <MouldFraction total={item.mouldTotal} prod={item.mouldProd} />
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div id="bo-recommendation-card" className="bg-gradient-to-br from-emerald-500/5 via-surface-container to-surface-container border border-outline-variant rounded-2xl shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant/60">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-emerald-600 text-xl font-black bg-emerald-500/10 p-2 rounded-xl">verified</span>
              <h4 className="font-black text-sm lg:text-base text-on-surface uppercase tracking-wide">Rekomendasi Pemenuhan &amp; Alokasi {allocationUnit}</h4>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase font-mono">Auto Allocator</span>
          </div>

          <button
            id="bo-back-to-list-button"
            className={boRecommendationFocused ? 'is-floating-visible' : ''}
            type="button"
            onClick={handleBackToList}
          >
            <span className="material-symbols-outlined text-sm">arrow_upward</span>
            Kembali ke daftar SKU
          </button>

          {!selectedSku ? (
            <div id="bo-recomm-container" className="bg-surface-container-high border border-outline-variant rounded-xl p-4 text-sm text-on-surface-variant">
              Tidak ada data Back Order.
            </div>
          ) : (
            <div id="bo-recomm-container" className="space-y-4 text-sm">
              <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">
                Data alokasi yang ditampilkan adalah informasi H+2 dari PPIC
              </p>
              <div className="bg-surface-container-high/40 p-4 rounded-xl border border-outline-variant/40">
                <span className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono block">SKU Prioritas Utama</span>
                <h5 className="text-base font-black text-on-surface mt-1">{selectedSku.desc}</h5>
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-sm">
                  <span className="font-black text-red-600 font-mono">Total BO: {selectedSku.boTon.toFixed(2)} Ton</span>
                  <span className="font-bold text-on-surface-variant">Pabrik: {selectedSku.plant}</span>
                </div>
              </div>

              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 pb-1 border-b border-primary/10">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-primary text-base">engineering</span>
                    <span className="text-xs font-black uppercase tracking-wide text-primary">{allocationUnit} yang sedang mengerjakan SKU ({runningMachines.length} {allocationUnit})</span>
                  </div>
                </div>
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-xs min-w-[360px]">
                    <thead>
                      <tr className="text-on-surface-variant font-label-mono uppercase text-[10px] tracking-wider border-b border-primary/15">
                        <th className="pb-2 text-center font-bold">{allocationUnit}</th>
                        <th className="pb-2 text-center font-bold">Tonase (Ton/Hari)</th>
                        <th className="pb-2 text-center font-bold">Performance (%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-primary/10 font-medium">
                      {runningMachines.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-3 text-center text-on-surface-variant font-semibold">Tidak ada {allocationUnit.toLowerCase()} berjalan untuk SKU ini.</td>
                        </tr>
                      ) : runningMachines.map((m) => (
                        <tr key={m.name} className="hover:bg-primary/5 transition-colors">
                          <td className="py-2 text-center font-bold text-on-surface">{m.name}</td>
                          <td className="py-2 text-center font-mono font-black text-on-surface">{m.output.toFixed(2)}</td>
                          <td className="py-2 text-center font-mono font-bold text-on-surface">{m.performance === null ? '-' : `${m.performance.toFixed(1)}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider font-label-mono">Rekomendasi Alokasi Mould Teroptimal ({recommendationOptions.length} Opsi)</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-bold text-on-surface-variant" aria-label="Keterangan warna status mould">
                  <span>Keterangan:</span>
                  {Object.values(recommendationStatuses).map((status) => (
                    <span key={status.label} className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className={`h-3.5 w-3.5 rounded ${status.card}`} />
                      {status.label}
                    </span>
                  ))}
                </div>
                {isCurrentPeriod && dataDate && today && dataDate !== today && (
                  <p className="text-xs text-on-surface-variant">Rekomendasi mould menggunakan data terkini, bukan data historis.</p>
                )}

                {!isCurrentPeriod ? (
                  <p className="text-sm font-semibold text-on-surface-variant">Rekomendasi tidak tersedia untuk informasi backdate</p>
                ) : recommendationOptions.map((opt, idx) => {
                  const statusMeta = recommendationStatuses[opt.status] || recommendationStatuses.IDLE;

                  return (
                    <div key={opt.id} className={`bo-machine-option p-4 rounded-xl ${statusMeta.card}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-1.5">
                        <span className="bo-machine-name font-extrabold text-sm text-on-surface">{opt.machine}</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase font-mono border ${statusMeta.badge}`}>{statusMeta.label}</span>
                          {idx === 0 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase font-mono bg-yellow-400 text-yellow-950 border border-yellow-500">Rekomendasi Utama</span>
                          ) : null}
                        </div>
                      </div>
                      <p className="bo-machine-detail text-xs text-on-surface-variant">Standar Output: <strong className="text-on-surface font-mono">{opt.standardOutput.toFixed(2)} Ton/hari</strong></p>
                      <p className="bo-machine-detail text-xs text-on-surface-variant">Item Berjalan: <strong className="text-on-surface">{opt.runningItem}</strong></p>
                      <p className="bo-machine-detail text-xs text-on-surface-variant">Performance: <strong className="text-on-surface font-mono">{opt.performance.toFixed(1)}%</strong> • Ratio Stock: <strong className="text-emerald-600 font-mono">{opt.stockRatio.toFixed(2)}</strong></p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      </>)}
    </section>
  );
}
