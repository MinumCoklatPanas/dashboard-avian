'use client';

import { useEffect, useState } from 'react';
import HeaderNav from './HeaderNav';
import HasilProduksiPage from '../../features/hasil-produksi/HasilProduksiPage';
import BackorderPage from '../../features/backorder/BackorderPage';
import { allowedFactories, allowedSubmenus } from '../../lib/auth/permissions.mjs';

const PRODUKSI_SUBMENUS = ['hasil_produksi', 'performa_mesin'];

// Pick the starting tab from the URL (?tab=...), falling back to the first page the user may see.
function resolveInitialTab(initialTab, submenus) {
  const canProduksi = submenus.includes('produksi');
  const canBackorder = submenus.includes('backorder');
  if (initialTab === 'backorder' && canBackorder) return 'backorder';
  if (PRODUKSI_SUBMENUS.includes(initialTab) && canProduksi) return initialTab;
  return canProduksi ? 'hasil_produksi' : 'backorder';
}

export default function DashboardShell({ session, initialTab }) {
  const submenus = allowedSubmenus(session);
  const startTab = resolveInitialTab(initialTab, submenus);
  const [activeTab, setActiveTab] = useState(startTab === 'backorder' ? 'backorder' : 'hasil_produksi');
  const [produksiSubmenu, setProduksiSubmenu] = useState(startTab === 'backorder' ? 'hasil_produksi' : startTab);
  const currentPage = activeTab === 'backorder' ? 'backorder' : produksiSubmenu;

  // Keep the current page in the URL so a refresh returns to it.
  useEffect(() => {
    if (submenus.length === 0) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('tab') === currentPage) return;
    url.searchParams.set('tab', currentPage);
    window.history.replaceState(window.history.state, '', url);
  }, [currentPage, submenus.length]);

  const handleTabChange = (tab) => {
    setActiveTab(tab === 'backorder' ? 'backorder' : 'hasil_produksi');
  };

  const handleProduksiSubmenuChange = (submenu) => {
    setActiveTab('hasil_produksi');
    setProduksiSubmenu(submenu);
  };

  return (
    <main className="w-full min-h-screen bg-background flex flex-col relative transition-all duration-300">
      <HeaderNav
        session={session}
        activeTab={currentPage}
        onChangeTab={handleTabChange}
      />

      <div id="main-content-area" className="p-gutter-lg max-w-[1600px] mx-auto w-full flex-1 flex flex-col">
        {submenus.length === 0 ? (
          <div id="no-access-message" className="m-auto max-w-md rounded-2xl border border-outline-variant bg-surface-container p-8 text-center">
            <span className="material-symbols-outlined text-primary">lock</span>
            <h2 className="mt-2 text-xl font-black text-on-surface">Belum ada akses</h2>
            <p className="mt-2 text-sm text-on-surface-variant">
              Akun Anda belum memiliki akses ke dashboard. Hubungi admin, lalu login kembali setelah akses diberikan.
            </p>
          </div>
        ) : activeTab === 'backorder' ? (
          <BackorderPage allowedFactories={allowedFactories(session, 'backorder')} />
        ) : (
          <HasilProduksiPage
            allowedFactories={allowedFactories(session, 'produksi')}
            produksiSubmenu={produksiSubmenu}
            onChangeProduksiSubmenu={handleProduksiSubmenuChange}
          />
        )}
      </div>
    </main>
  );
}
