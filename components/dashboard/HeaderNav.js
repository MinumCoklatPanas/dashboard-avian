import Link from 'next/link';
import { allowedSubmenus } from '../../lib/auth/permissions.mjs';

export default function HeaderNav({ session, activeTab, onChangeTab }) {
  const submenus = allowedSubmenus(session);
  const base =
    'header-tab-btn flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold font-label-mono transition-all shrink-0 whitespace-nowrap active:scale-95';

  const comingSoon =
    'header-tab-btn flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold font-label-mono transition-all shrink-0 whitespace-nowrap text-on-surface-variant/70 bg-surface-container-low cursor-not-allowed';

  return (
    <header className="sticky top-0 z-50 w-full bg-surface border-b border-outline-variant shadow-sm select-none">
      <div id="header-brand-row" className="flex items-center justify-between px-4 lg:px-6 h-14 border-b border-outline-variant/50 gap-4">
        <button
          type="button"
          onClick={() => onChangeTab(submenus.includes('produksi') ? 'hasil_produksi' : 'backorder')}
          title="Kembali ke Dashboard"
          className="flex items-center gap-3 shrink-0 cursor-pointer group"
        >
          <img
            id="power-brand-logo"
            src="/power-logo.png"
            alt="POWER Pipe &amp; Fitting"
            className="block h-[42px] w-[122px] object-contain"
          />
        </button>

        <div className="flex items-center gap-2" id="header-utility-controls">
          {session.isAdmin && (
            <Link href="/admin/users" id="header-link-users" className={`${base} text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high`}>
              Kelola User
            </Link>
          )}
          <div className="h-6 w-px bg-outline-variant/60" id="header-profile-divider" />

          <div id="profile-container" className="flex items-center gap-2.5 hover:bg-surface-container-high p-1 pr-3 rounded-full transition-colors" title="User Profile">
            <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center overflow-hidden border border-outline-variant shrink-0">
              <img
                className="w-full h-full object-cover"
                id="profile-img"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBkCJ1qyZpSjcXD2NNmwpoMH6gsIw5V-yxqNRfTIPNPN9Ud_TkMh1n7ElYE5x5CmvRERiznMgdYCpaPw4c8tJCbdKbrmhJtK4ya1U89D0FDPTIwH79wwTV8j61Ry1T60N4Pv3twc1YWIfRqngJPv5yenOJ7KJXQikJ9HeHLvsQ07bJnRejt5BhgH9NyMNlTHTSFhq2eyiulflWLIQLCdrEbfVVsMu3j3wrMz3U_b5SyDylUfZetUAbfI6eruzrSCbCxvE7Dh_vgP3O6"
                alt="User Profile"
              />
            </div>
            <div className="hidden sm:flex flex-col">
              <span id="profile-name" className="text-body-sm font-bold text-on-surface leading-tight">{session.username}</span>
              <span id="profile-role" className="text-[10px] font-label-mono text-on-surface-variant uppercase tracking-wider leading-none">{session.isAdmin ? 'Admin' : 'User'}</span>
            </div>
          </div>

          <form action="/api/logout" method="post">
            <button type="submit" className="oee-logout" aria-label="Logout" title="Logout">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="21" height="21" aria-hidden="true">
                <path d="M13 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-2M9 12h13m-4-4 4 4-4 4" />
              </svg>
            </button>
          </form>
        </div>
      </div>

      <div className="w-full bg-surface-container-lowest/80 px-3 lg:px-6 relative z-40">
        <nav className="flex items-center gap-1.5 py-2 overflow-visible" id="header-nav-tabs">
          {submenus.includes('produksi') && (
            <button
              type="button"
              onClick={() => onChangeTab('hasil_produksi')}
              id="header-link-produksi"
              className={`${base} ${(activeTab === 'hasil_produksi' || activeTab === 'performa_mesin')
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'}`}
            >
              <span>Produksi</span>
            </button>
          )}

          {submenus.includes('backorder') && (
            <button
              type="button"
              onClick={() => onChangeTab('backorder')}
              id="header-link-backorder"
              className={`${base} ${
                activeTab === 'backorder'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <span>Back Order</span>
            </button>
          )}

          <button type="button" disabled className={comingSoon} title="Belum dikonversi">
            <span className="material-symbols-outlined text-sm">fact_check</span>
            <span>QC</span>
          </button>

          <button type="button" disabled className={comingSoon} title="Belum dikonversi">
            <span className="material-symbols-outlined text-sm">build</span>
            <span>Maintenance</span>
          </button>

          <button type="button" disabled className={comingSoon} title="Belum dikonversi">
            <span className="material-symbols-outlined text-sm">engineering</span>
            <span>Engineering</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
