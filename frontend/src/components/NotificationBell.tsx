import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';
import { AppScreen } from '../types/simakm';

interface LiveNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  targetScreen: AppScreen;
}

const STAGE_EXPECTED_STATUS: Record<string, string> = {
  dpa: 'menunggu_dpa',
  admin_kemahasiswaan: 'menunggu_admin',
  kaprodi: 'menunggu_kaprodi',
};

export const NotificationBell: React.FC = () => {
  const { user, activeRole, hasPermission } = useAuth();
  const { setActiveScreen } = useSimAkm();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LiveNotification[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  const storageKey = `sikma_read_notif_${user?.user_id || 'guest'}_${activeRole?.role_name || 'default'}`;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) setReadIds(saved);
    } catch {
      setReadIds([]);
    }
  }, [storageKey]);

  const fetchNotifications = useCallback(async () => {
    if (!user || !activeRole) return;
    const roleName = activeRole.role_name;

    try {
      if (hasPermission('dashboard.mahasiswa')) {
        const res = await api.get<any[]>('/pengajuan/');
        const mapped: LiveNotification[] = (res.data || []).slice(0, 8).map((p) => {
          const st = p.status_validasi;
          const lastLog = Array.isArray(p.logs) && p.logs.length > 0 ? p.logs[p.logs.length - 1] : null;
          let title = 'Pengajuan Diproses';
          let message = `"${p.nama_acara}" sedang menunggu tahap validasi berikutnya.`;

          if (st === 'disetujui') {
            title = `Pengajuan Disetujui (+${Number(p.bobot_poin).toFixed(2)} Poin)`;
            message = `"${p.nama_acara}" telah disahkan oleh Kaprodi.`;
          } else if (st === 'ditolak') {
            title = 'Pengajuan Ditolak — Perlu Perbaikan';
            message = lastLog?.alasan_penolakan
              ? `"${p.nama_acara}": ${lastLog.alasan_penolakan}`
              : `"${p.nama_acara}" ditolak. Klik untuk mengajukan ulang.`;
          } else if (st === 'menunggu_admin') {
            title = 'Lolos Validasi DPA';
            message = `"${p.nama_acara}" diteruskan ke Admin Kemahasiswaan.`;
          } else if (st === 'menunggu_kaprodi') {
            title = 'Lolos Validasi Admin Kemahasiswaan';
            message = `"${p.nama_acara}" menunggu pengesahan akhir Kaprodi.`;
          } else if (st === 'menunggu_dpa') {
            title = 'Menunggu Validasi DPA';
            message = `"${p.nama_acara}" telah terkirim ke DPA Anda.`;
          }

          return {
            id: `mhs-${p.pengajuan_poin_id}-${st}`,
            title,
            message,
            time: p.tanggal_kegiatan || 'Terbaru',
            targetScreen: 'riwayat',
          };
        });
        setItems(mapped);
      } else if (hasPermission('validasi.view')) {
        const res = await api.get<any[]>(`/pengajuan/?active_role=${roleName}`);
        const expected = STAGE_EXPECTED_STATUS[roleName];
        const pending = (res.data || []).filter((p) => p.status_validasi === expected);

        const mapped: LiveNotification[] = pending.slice(0, 10).map((p) => ({
          id: `val-${roleName}-${p.pengajuan_poin_id}`,
          title: `Antrean Validasi: ${p.nama_mahasiswa}`,
          message: `${p.nama_acara} (+${Number(p.bobot_poin).toFixed(2)} Poin) menunggu keputusan Anda.`,
          time: `NIM ${p.nim} • Sem ${p.nomor_semester}`,
          targetScreen: 'validasi',
        }));
        setItems(mapped);
      } else {
        setItems([]);
      }
    } catch {
      // Abaikan diam-diam jika jaringan sedang sibuk
    }
  }, [user, activeRole]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = useMemo(
    () => items.filter((n) => !readIds.includes(n.id)).length,
    [items, readIds]
  );

  const persistRead = (nextIds: string[]) => {
    setReadIds(nextIds);
    localStorage.setItem(storageKey, JSON.stringify(nextIds));
  };

  const markNotificationRead = (id: string) => {
    if (!readIds.includes(id)) {
      persistRead([...readIds, id]);
    }
  };

  const markAllNotificationsRead = () => {
    persistRead(items.map((n) => n.id));
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Notifikasi"
        aria-expanded={open}
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) fetchNotifications();
        }}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-card text-on-surface border border-outline hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent transition-colors duration-150 shrink-0"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          notifications
        </span>
        {unreadCount > 0 && (
          <span
            role="status"
            aria-label={`${unreadCount} notifikasi baru`}
            className="absolute top-2 right-2 w-2 h-2 rounded-full bg-error"
          />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-gutter-xs w-80 sm:w-96 rounded-xl bg-surface-card border border-outline shadow-sm z-40 overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between gap-gutter-sm bg-surface">
            <span className="font-headline text-label-lg text-on-surface">
              Notifikasi ({unreadCount} baru)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="font-label text-label-sm text-accent hover:underline"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>
          <ul className="divide-y divide-outline max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <li className="p-gutter-lg text-center font-body text-body-sm text-text-muted">
                Tidak ada pembaruan antrean saat ini.
              </li>
            ) : (
              items.map((n) => {
                const isRead = readIds.includes(n.id);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setActiveScreen(n.targetScreen);
                        setOpen(false);
                      }}
                      className={`w-full text-left px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs hover:bg-surface transition-colors ${
                        isRead ? 'bg-surface-card' : 'bg-primary-container/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-on-surface">{n.title}</span>
                        {!isRead && (
                          <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <p className="font-body text-body-sm text-text-secondary">{n.message}</p>
                      <span className="font-mono text-label-sm text-text-muted tabular-nums">
                        {n.time}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};