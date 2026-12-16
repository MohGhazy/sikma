import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';
import { AppScreen } from '../types/simakm';

interface NavItem {
  id: AppScreen;
  label: string;
  icon: string;
  badge?: number;
}

const ROLE_LABELS: Record<string, string> = {
  mahasiswa: 'Mahasiswa',
  dpa: 'DPA (Dosen Wali)',
  kaprodi: 'Kaprodi',
  admin_kemahasiswaan: 'Admin Kemahasiswaan',
  admin_master: 'Admin Master',
};

const STAGE_EXPECTED_STATUS: Record<string, string> = {
  dpa: 'menunggu_dpa',
  admin_kemahasiswaan: 'menunggu_admin',
  kaprodi: 'menunggu_kaprodi',
};

export const ShellLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, activeRole, switchRole, logout, hasPermission } = useAuth();
  const { activeScreen, setActiveScreen, toasts, dismissToast } = useSimAkm();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [queueBadgeCount, setQueueBadgeCount] = useState<number>(0);

  const roleName = activeRole?.role_name || 'mahasiswa';

  // Ambil jumlah antrean validasi (atau pengajuan ditolak untuk mahasiswa) secara real-time
  const fetchSidebarBadge = useCallback(async () => {
    if (!user || !activeRole) return;
    try {
      if (hasPermission('validasi.view')) {
        const res = await api.get<any[]>(`/pengajuan/?active_role=${roleName}`);
        const expected = STAGE_EXPECTED_STATUS[roleName];
        const count = (res.data || []).filter((p) => p.status_validasi === expected).length;
        setQueueBadgeCount(count);
      } else if (hasPermission('dashboard.mahasiswa')) {
        const res = await api.get<any[]>('/pengajuan/');
        const rejectedCount = (res.data || []).filter((p) => p.status_validasi === 'ditolak').length;
        setQueueBadgeCount(rejectedCount);
      } else {
        setQueueBadgeCount(0);
      }
    } catch {
      // Abaikan diam-diam jika offline
    }
  }, [user, activeRole, roleName]);

  useEffect(() => {
    fetchSidebarBadge();
  }, [fetchSidebarBadge, activeScreen]);

  const navItems: NavItem[] = [
    ...(hasPermission('dashboard.mahasiswa')
      ? [
          { id: 'dashboard' as AppScreen, label: 'Dashboard', icon: 'dashboard' },
          { id: 'pengajuan' as AppScreen, label: 'Ajukan Kegiatan', icon: 'add_circle' },
          {
            id: 'riwayat' as AppScreen,
            label: 'Riwayat Pengajuan',
            icon: 'history',
            badge: queueBadgeCount > 0 ? queueBadgeCount : undefined,
          },
          { id: 'profil' as AppScreen, label: 'Profil & DPA', icon: 'badge' },
        ]
      : []),
    ...(hasPermission('validasi.view')
      ? [
          {
            id: 'validasi' as AppScreen,
            label: 'Antrean Validasi',
            icon: 'fact_check',
            badge: queueBadgeCount > 0 ? queueBadgeCount : undefined,
          },
          { id: 'riwayat-validasi' as AppScreen, label: 'Riwayat Validasi', icon: 'history' },
        ]
      : []),
    ...(hasPermission('rubrik.manage')
      ? [{ id: 'rubrik' as AppScreen, label: 'Master Rubrik Poin', icon: 'account_tree' }]
      : []),
    ...(hasPermission('users.manage')
      ? [{ id: 'pengguna' as AppScreen, label: 'Manajemen Pengguna', icon: 'manage_accounts' }]
      : []),
    ...(hasPermission('katalog.view')
      ? [{ id: 'katalog' as AppScreen, label: 'Katalog Rubrik Poin', icon: 'menu_book' }]
      : []),
  ];

  const defaultHomeScreen: AppScreen = hasPermission('dashboard.mahasiswa')
    ? 'dashboard'
    : hasPermission('validasi.view')
    ? 'validasi'
    : 'rubrik';

  const handleNavClick = (screen: AppScreen) => {
    setActiveScreen(screen);
    setMobileMenuOpen(false);
  };

  const handleRoleSwitch = (nextRole: string) => {
    switchRole(nextRole);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full gap-gutter-xl">
      <div className="flex flex-col gap-section">
        {/* Brand Logo */}
        <div className="flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => handleNavClick(defaultHomeScreen)}
            className="flex items-center gap-gutter-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent rounded-lg"
          >
            <div className="w-10 h-10 rounded-lg bg-accent text-on-accent flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                school
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-primary tracking-tight">
                SIKMA
              </span>
              <span className="font-label text-label-sm text-primary-container">
                {ROLE_LABELS[roleName] || 'Portal SIKMA'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden w-8 h-8 rounded-DEFAULT text-primary-container hover:bg-white/10 flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Navigasi Utama" className="flex flex-col gap-gutter-xs">
          {navItems.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-md rounded-DEFAULT font-label text-label-lg transition-colors duration-150 text-left ${
                  isActive
                    ? 'bg-accent text-on-accent'
                    : 'text-primary-container hover:bg-surface-card hover:text-on-surface'
                }`}
              >
                <span className="flex items-center gap-gutter-md min-w-0">
                  <span
                    className={`material-symbols-outlined text-title-md shrink-0 ${
                      isActive ? 'material-symbols-filled' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-surface-card text-accent'
                        : 'bg-error text-on-primary'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Multi-Role Switcher */}
        {user && user.roles.length > 1 && (
          <div className="pt-gutter-md border-t border-white/15 flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-primary-container/80 uppercase tracking-wider px-gutter-xs">
              Ganti Peran Aktif
            </span>
            <div className="grid grid-cols-1 gap-gutter-xs">
              {user.roles.map((r) => {
                const active = activeRole?.role_name === r.role_name;
                return (
                  <button
                    key={r.user_role_id}
                    type="button"
                    onClick={() => handleRoleSwitch(r.role_name)}
                    className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT font-label text-label-md transition-colors text-left ${
                      active
                        ? 'bg-white/15 text-on-primary border border-white/25'
                        : 'text-primary-container/80 hover:bg-white/10 hover:text-on-primary'
                    }`}
                  >
                    <span className="truncate">{ROLE_LABELS[r.role_name] || r.role_name}</span>
                    {r.kode_prodi && (
                      <span className="font-mono text-mono-sm opacity-80">{r.kode_prodi}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Profile Card & Logout */}
      <div className="flex flex-col gap-gutter-sm">
        {user && (
          <div className="rounded-xl bg-surface-card text-on-surface-card p-gutter-lg flex flex-col gap-gutter-sm border border-outline">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-text-muted uppercase">
                {ROLE_LABELS[roleName] || roleName}
              </span>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Aktif
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-label text-label-lg text-on-surface">{user.nama_lengkap}</p>
              <p className="font-mono text-mono-sm text-accent tabular-nums">
                {roleName === 'mahasiswa' ? `NIM ${user.username}` : `ID ${user.username}`}
              </p>
            </div>
            <div className="pt-gutter-sm border-t border-outline flex flex-col gap-gutter-xs">
              {user.mahasiswa_info ? (
                <>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-sm text-text-muted">Prodi</span>
                    <span className="font-label text-label-md text-on-surface text-right">
                      {user.mahasiswa_info.nama_prodi}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-sm text-text-muted">Angkatan</span>
                    <span className="font-label text-label-md text-on-surface tabular-nums">
                      {user.mahasiswa_info.kode_tahun_akademik}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-text-muted">Scope</span>
                  <span className="font-label text-label-md text-on-surface text-right">
                    {activeRole?.nama_prodi || 'Pilih Program Studi'}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={logout}
          className="text-left px-gutter-md py-gutter-sm rounded-DEFAULT text-label-md text-primary-container hover:bg-white/10 hover:text-on-primary transition-colors flex items-center gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            logout
          </span>
          <span>Keluar (Logout)</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-primary text-on-primary flex-col justify-between p-gutter-xl border-r border-outline sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-primary/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-primary text-on-primary flex flex-col justify-between p-gutter-xl h-full overflow-y-auto z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Menu Trigger Bar */}
        <div className="lg:hidden bg-primary text-on-primary px-gutter-lg py-gutter-md flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-8 h-8 rounded-lg bg-accent text-on-accent flex items-center justify-center">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                school
              </span>
            </div>
            <span className="font-headline text-title-md">SIKMA</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu navigasi"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-white/10 text-on-primary font-label text-label-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              menu
            </span>
            <span>Menu</span>
          </button>
        </div>

        {children}
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-gutter-sm max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl border p-gutter-md shadow-sm flex items-center justify-between gap-gutter-md ${
                t.type === 'error'
                  ? 'bg-error-container border-error text-on-error-container'
                  : t.type === 'info'
                  ? 'bg-primary-container border-accent text-on-primary-container'
                  : 'bg-surface-card border-success text-on-surface'
              }`}
            >
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    t.type === 'error'
                      ? 'text-error-text'
                      : t.type === 'info'
                      ? 'text-accent'
                      : 'text-success'
                  }`}
                  aria-hidden="true"
                >
                  {t.type === 'error'
                    ? 'error'
                    : t.type === 'info'
                    ? 'info'
                    : 'check_circle'}
                </span>
                <span className="font-label text-label-md">{t.text}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Tutup notifikasi"
                className="text-text-muted hover:text-on-surface shrink-0"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};