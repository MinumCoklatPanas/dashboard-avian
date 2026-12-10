'use client';

import { useState } from 'react';
import HeaderNav from './HeaderNav';
import HasilProduksiPage from '../../features/hasil-produksi/HasilProduksiPage';
import BackorderPage from '../../features/backorder/BackorderPage';
import { allowedFactories, allowedSubmenus } from '../../lib/auth/permissions.mjs';

export default function DashboardShell({ session }) {
  const submenus = allowedSubmenus(session);
  const [activeTab, setActiveTab] = useState(submenus.includes('produksi') ? 'hasil_produksi' : 'backorder');
  const [produksiSubmenu, setProduksiSubmenu] = useState('hasil_produksi');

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
        activeTab={activeTab === 'backorder' ? activeTab : produksiSubmenu}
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
