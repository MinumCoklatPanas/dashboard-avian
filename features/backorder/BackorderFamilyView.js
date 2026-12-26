'use client';

import { useEffect, useMemo, useState } from 'react';
import { buildBackorderFamilyTree, familyNodeIds, visibleFamilyNodes } from '../../lib/data/backorderFamilyTree.mjs';

const PLANT_COLUMNS = [
  { code: 'IPW', plant: 'Wotan' },
  { code: 'IPC', plant: 'Cirebon' },
];

function formatTon(value) {
  return value.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

const ROW_CLASS_BY_LEVEL = [
  'bg-[#e2f2f4] font-black text-[#2b6d7a]',
  'bg-surface-container-high font-bold',
];

// "BO Family & Tipe SKU": collapsible tree of back order per product line, family, SKU type and SKU status.
export default function BackorderFamilyView({ rows, plant }) {
  const tree = useMemo(() => buildBackorderFamilyTree(rows), [rows]);
  const [expanded, setExpanded] = useState(() => new Set());
  const columns = PLANT_COLUMNS.filter((column) => plant === 'all' || column.plant === plant);

  // Like the legacy dashboard, open lines and families when the data changes.
  useEffect(() => {
    setExpanded(new Set(familyNodeIds(tree, 1)));
  }, [tree]);

  const visibleNodes = visibleFamilyNodes(tree, expanded);
  const grandTotal = tree.reduce((sum, node) => sum + node.total, 0);
  const anyOpen = tree.some((node) => expanded.has(node.id));

  const toggleNode = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setExpanded(anyOpen ? new Set() : new Set(familyNodeIds(tree)));
  };

  return (
    <div id="bo-family-view" className="bg-surface-container border border-outline-variant rounded-2xl shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-outline-variant/60">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">account_tree</span>
          <h3 className="font-black text-sm lg:text-base text-on-surface">Top Back Order by Family dan Tipe SKU</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="bo-family-toggle-all"
            onClick={toggleAll}
            aria-expanded={anyOpen}
            disabled={tree.length === 0}
            className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-bold"
          >
            {anyOpen ? 'Tutup semua' : 'Buka semua'}
          </button>
          <strong id="bo-family-grand-total" className="text-xs text-primary">{formatTon(grandTotal)} Ton Total</strong>
        </div>
      </div>
      <div className="overflow-y-auto overflow-x-hidden custom-scrollbar max-h-[72vh]">
        <table id="bo-family-table" className={`w-full text-xs bo-family-cols-${columns.length}`}>
          <thead className="text-on-surface-variant uppercase">
            <tr>
              <th className="sticky top-0 z-10 bg-surface-container-high p-3 text-left">Family/Tipe</th>
              <th className="sticky top-0 z-10 bg-surface-container-high p-3 text-right">Total (Ton)</th>
              {columns.map((column) => (
                <th key={column.code} className="sticky top-0 z-10 bg-surface-container-high p-3 text-right">{column.code} (Ton)</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleNodes.length === 0 ? (
              <tr>
                <td colSpan={2 + columns.length} className="p-4 text-center text-on-surface-variant font-semibold">
                  Tidak ada data Back Order.
                </td>
              </tr>
            ) : visibleNodes.map((node) => {
              const isOpen = expanded.has(node.id);
              return (
                <tr key={node.id} className={`border-t border-outline-variant/50 ${ROW_CLASS_BY_LEVEL[node.level] || 'bg-white'}`}>
                  <td className="p-2.5 text-on-surface bo-family-label" style={{ '--bo-family-level': node.level }}>
                    {node.children.length ? (
                      <button
                        type="button"
                        onClick={() => toggleNode(node.id)}
                        aria-expanded={isOpen}
                        className="inline-flex items-center gap-1 text-left"
                      >
                        <span className="material-symbols-outlined text-base text-primary">{isOpen ? 'expand_more' : 'chevron_right'}</span>
                        {node.label}
                      </button>
                    ) : (
                      <span className="pl-5">{node.label}</span>
                    )}
                  </td>
                  <td className="p-2.5 text-right font-bold">{formatTon(node.total)}</td>
                  {columns.map((column) => (
                    <td key={column.code} className="p-2.5 text-right">{formatTon(node.byPlant[column.code] || 0)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
