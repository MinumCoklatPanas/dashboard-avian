'use client';

import { useEffect, useState } from 'react';
import { withUnavailableSelang } from '../../lib/data/productionCategories.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const CATEGORIES = { pipa: { label: 'Pipa', color: '#2b6d7a' }, fitting: { label: 'Fitting', color: '#475569' }, selang: { label: 'Selang', color: '#0e7490' } };
const factoryLabels = { all: 'Gabungan IPW + IPC', wotan: 'IPW · AAIP Wotan', cirebon: 'IPC · AAIP Cirebon' };

function formatTon(value) {
  return value == null ? '—' : `${value.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Ton`;
}

function complete(data) {
  return data && data.monthsAvailable === data.monthsExpected;
}

function availability(data) {
  return data && !complete(data) ? `Data tersedia ${data.monthsAvailable}/${data.monthsExpected} bulan` : '';
}

export default function AnnualProductionSummary({ factory, year }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const key = `${factory}:${year}`;

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ factory, year });
        const response = await fetch(`/api/hasil-produksi/annual-comparison?${params}`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Gagal memuat perbandingan produksi tahunan.');
        setResult({ key, data: await response.json() });
      } catch (err) {
        if (err.name !== 'AbortError') {
          setResult(null);
          setError('Gagal memuat perbandingan produksi tahunan.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [factory, year, key]);

  const data = result?.key === key ? result.data : null;
  const period = data?.comparisonMonth ? `Jan–${MONTHS[data.comparisonMonth - 1]}` : '';

  return (
    <section id={factory === 'all' ? 'hp-all-annual-summary' : `hp-${factory}-annual-summary`} className="produksi-subpart-hasil hp-annual-summary scroll-mt-24" aria-label="Hasil Produksi Tahunan">
      <div className="hp-annual-heading">
        <div>
          <h3>Hasil Produksi Tahunan</h3>
          <p>Perbandingan aktual Januari hingga bulan berjalan · {factoryLabels[factory]}</p>
          <p>Data bulan berjalan dapat belum lengkap, sedangkan tahun sebelumnya mencakup satu bulan penuh.</p>
        </div>
      </div>
      {loading || (!data && !error) ? <p className="hp-annual-message" role="status">Memuat perbandingan tahunan...</p> : null}
      {error ? <p className="hp-annual-error" role="alert">{error}</p> : null}
      {data && !loading && (
        <div className="hp-annual-grid">
          {withUnavailableSelang(factory, data.categories, (category) => category.key === 'selang', { key: 'selang', unavailable: true }).map((category) => {
            const meta = CATEGORIES[category.key];
            if (!meta) return null;
            const comparable = complete(category.current) && complete(category.previous);
            const growth = comparable && category.previous.actual !== 0
              ? ((category.current.actual - category.previous.actual) / category.previous.actual) * 100 : null;
            const growthLabel = growth == null ? '—' : `${growth > 0 ? '+' : ''}${growth.toFixed(1)}%`;
            const growthColor = growth == null ? 'text-slate-500' : growth >= 0 ? 'text-emerald-700' : 'text-red-600';
            return (
              <article className="hp-annual-category" key={category.key}>
                <div className="hp-annual-category-head" style={{ borderLeft: `4px solid ${meta.color}` }}><h4>{meta.label}</h4></div>
                <div className="hp-annual-current">
                  <span className="hp-annual-ytd-label">YTD · {period}</span>
                  <div className="hp-annual-current-grid">
                    {[{ year: data.previousYear, value: category.previous }, { year: data.year, value: category.current }].map(({ year: valueYear, value }) => (
                      <div key={valueYear}>
                        <span className="hp-annual-metric-period">{period} {valueYear}</span>
                        <strong className="hp-annual-metric-value">{formatTon(value?.actual)}</strong>
                        {availability(value) && <span className="hp-annual-availability">{availability(value)}</span>}
                      </div>
                    ))}
                  </div>
                  <div className={`hp-annual-change ${growthColor}`}>
                    YoY: {growthLabel}
                  </div>
                  {category.unavailable && <span className="hp-annual-availability">Data Selang belum tersedia untuk IPW.</span>}
                </div>
                <div className="hp-annual-history-label">Tahun Kalender (Ton)</div>
                <div className="overflow-x-auto custom-scrollbar">
                  <table aria-label={`Rekap tahunan ${meta.label}`}>
                    <thead><tr><th>Tahun</th><th>Target</th><th>Aktual</th><th>YoY {period}</th></tr></thead>
                    <tbody>
                      {[{ year: data.year, value: category.currentAnnual, end: data.currentYearEndMonth }, { year: data.previousYear, value: category.previousAnnual, end: 12 }].map(({ year: valueYear, value, end }) => (
                        <tr key={valueYear}>
                          <th scope="row">{valueYear}{end < 12 ? ` (Jan–${MONTHS[end - 1]})` : ''}</th>
                          <td>{formatTon(value?.target)}{availability(value) && <span className="hp-annual-availability">{availability(value)}</span>}</td>
                          <td>{formatTon(value?.actual)}</td>
                          <td className={valueYear === data.year ? growthColor : 'text-slate-500'}>{valueYear === data.year ? growthLabel : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
