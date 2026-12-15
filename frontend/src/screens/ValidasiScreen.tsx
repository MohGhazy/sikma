import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { AVATAR_DOSEN, AVATAR_MAHASISWA } from '../data/initialData';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

type StatusTab = 'pending' | 'approved' | 'rejected';

interface BuktiApiItem {
  bukti_pengajuan_id: number;
  rubrik_syarat_dokumen_id: number;
  nama_dokumen: string;
  tipe_input: string;
  is_wajib: boolean;
  file_path: string | null;
  file_url: string | null;
  url_link: string | null;
}

interface ValidasiLogApiItem {
  validasi_log_id: number;
  tahap_validasi: 'dpa' | 'admin_kemahasiswaan' | 'kaprodi';
  hasil_validasi: 'disetujui' | 'ditolak';
  alasan_penolakan: string | null;
  validator_nama: string;
  validator_username: string;
  validated_at: string;
}

interface PengajuanApiItem {
  pengajuan_poin_id: number;
  nim: string;
  nama_mahasiswa: string;
  kode_prodi: string;
  nama_prodi: string;
  tahun_angkatan: number;
  semester_id: number;
  nomor_semester: number;
  nama_semester: string;
  rubrik_poin_id: number;
  unsur_nama: string;
  sub_unsur_nama: string;
  kegiatan_nama: string;
  tingkat: string | null;
  peran_capaian: string | null;
  bobot_poin: string;
  nama_acara: string;
  tanggal_kegiatan: string;
  status_validasi: 'menunggu_dpa' | 'menunggu_admin' | 'menunggu_kaprodi' | 'disetujui' | 'ditolak';
  alasan_penolakan_terakhir: string | null;
  bukti_list: BuktiApiItem[];
  validasi_logs: ValidasiLogApiItem[];
  create_at: string;
}

const ROLE_EXPECTED_STATUS: Record<string, string> = {
  dpa: 'menunggu_dpa',
  admin_kemahasiswaan: 'menunggu_admin',
  kaprodi: 'menunggu_kaprodi',
};

const ROLE_LABELS: Record<string, string> = {
  dpa: 'Dosen Pembimbing Akademik (DPA)',
  admin_kemahasiswaan: 'Admin Kemahasiswaan',
  kaprodi: 'Ketua Program Studi (Kaprodi)',
};

const STATUS_DISPLAY: Record<string, string> = {
  menunggu_dpa: 'Menunggu DPA',
  menunggu_admin: 'Menunggu Admin',
  menunggu_kaprodi: 'Menunggu Kaprodi',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

export const ValidasiScreen: React.FC = () => {
  const { user, activeRole, switchRole } = useAuth();
  const { pushToast } = useSimAkm();

  const roleName = activeRole?.role_name || 'dpa';
  const expectedPendingStatus = ROLE_EXPECTED_STATUS[roleName] || 'menunggu_dpa';

  const [submissions, setSubmissions] = useState<PengajuanApiItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submittingAction, setSubmittingAction] = useState<boolean>(false);

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [statusTab, setStatusTab] = useState<StatusTab>('pending');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeDocIdx, setActiveDocIdx] = useState<number>(0);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [rejectModalOpen, setRejectModalOpen] = useState<boolean>(false);
  const [rejectReason, setRejectReason] = useState<string>('');

  const roleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<PengajuanApiItem[]>(`/pengajuan/?active_role=${roleName}`);
      setSubmissions(res.data);
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal memuat antrean validasi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [roleName]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const queueItems = useMemo(() => {
    return submissions.filter((sub) => {
      if (statusTab === 'pending') {
        if (sub.status_validasi !== expectedPendingStatus) return false;
      } else if (statusTab === 'approved') {
        if (sub.status_validasi !== 'disetujui') return false;
      } else if (statusTab === 'rejected') {
        if (sub.status_validasi !== 'ditolak') return false;
      }

      if (semesterFilter !== 'all' && String(sub.nomor_semester) !== semesterFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          sub.nama_mahasiswa.toLowerCase().includes(q) ||
          sub.nim.toLowerCase().includes(q) ||
          sub.nama_acara.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [submissions, statusTab, expectedPendingStatus, semesterFilter, searchQuery]);

  const totalPendingCount = useMemo(
    () => submissions.filter((s) => s.status_validasi === expectedPendingStatus).length,
    [submissions, expectedPendingStatus]
  );

  const selectedItem: PengajuanApiItem | undefined = useMemo(
    () => queueItems.find((item) => item.pengajuan_poin_id === selectedId) ?? queueItems[0],
    [queueItems, selectedId]
  );

  useEffect(() => {
    setActiveDocIdx(0);
    setZoomPct(100);
  }, [selectedItem?.pengajuan_poin_id]);

  const activeEvidence = selectedItem?.bukti_list[activeDocIdx] ?? selectedItem?.bukti_list[0];
  const canValidateSelected = selectedItem?.status_validasi === expectedPendingStatus;

  const handleApprove = async () => {
    if (!selectedItem) return;
    setSubmittingAction(true);
    try {
      await api.post(`/pengajuan/${selectedItem.pengajuan_poin_id}/validasi/`, {
        hasil_validasi: 'disetujui',
        active_role: roleName,
      });
      pushToast(`Pengajuan "${selectedItem.nama_acara}" berhasil disetujui.`, 'success');
      await fetchQueue();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menyetujui pengajuan.', 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!selectedItem) return;
    if (!rejectReason.trim()) {
      pushToast('Alasan penolakan wajib diisi.', 'error');
      return;
    }
    setSubmittingAction(true);
    try {
      await api.post(`/pengajuan/${selectedItem.pengajuan_poin_id}/validasi/`, {
        hasil_validasi: 'ditolak',
        alasan_penolakan: rejectReason.trim(),
        active_role: roleName,
      });
      pushToast(`Pengajuan "${selectedItem.nama_acara}" ditolak.`, 'info');
      setRejectReason('');
      setRejectModalOpen(false);
      await fetchQueue();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menolak pengajuan.', 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const getStepState = (sub: PengajuanApiItem, step: 1 | 2 | 3) => {
    if (sub.status_validasi === 'disetujui') return 'done';
    if (sub.status_validasi === 'menunggu_dpa') return step === 1 ? 'active' : 'upcoming';
    if (sub.status_validasi === 'menunggu_admin') {
      return step === 1 ? 'done' : step === 2 ? 'active' : 'upcoming';
    }
    if (sub.status_validasi === 'menunggu_kaprodi') {
      return step === 1 || step === 2 ? 'done' : 'active';
    }
    // Ditolak: cek log untuk tahu di tahap mana ditolak
    const tahapMap: Record<number, string> = {
      1: 'dpa',
      2: 'admin_kemahasiswaan',
      3: 'kaprodi',
    };
    const log = sub.validasi_logs.find((l) => l.tahap_validasi === tahapMap[step]);
    if (log?.hasil_validasi === 'disetujui') return 'done';
    if (log?.hasil_validasi === 'ditolak') return 'rejected';
    return 'upcoming';
  };

  const formatDateShort = (iso: string) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const isPdfUrl = (url?: string | null) => Boolean(url && url.toLowerCase().endsWith('.pdf'));

  const verifikatorRoles = (user?.roles || []).filter((r) => r.role_name !== 'mahasiswa');

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-lg flex-wrap">
          <div className="flex items-center gap-gutter-md flex-wrap">
            <h1 className="font-headline text-headline-lg text-on-surface whitespace-nowrap">
              Antrean Validasi Pengajuan
            </h1>
            <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md tabular-nums whitespace-nowrap">
              {totalPendingCount} Menunggu Tindakan
            </span>
          </div>

          {/* Role Switcher Dropdown (Aktif jika multi-role, statis jika 1 role) */}
          <div className="flex items-center gap-gutter-md shrink-0 flex-wrap">
            <div ref={roleRef} className="relative">
              <button
                type="button"
                aria-haspopup={verifikatorRoles.length > 1 ? 'listbox' : undefined}
                aria-expanded={verifikatorRoles.length > 1 ? roleMenuOpen : undefined}
                onClick={() => verifikatorRoles.length > 1 && setRoleMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-primary-container border border-accent text-on-primary-container font-label text-label-md hover:bg-accent-container transition-colors duration-150 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                  admin_panel_settings
                </span>
                <span>
                  Mode Aktif: {ROLE_LABELS[roleName] || roleName}
                  {activeRole?.nama_prodi ? ` (${activeRole.nama_prodi})` : ''}
                </span>
                {verifikatorRoles.length > 1 && (
                  <>
                    <span className="hidden sm:inline-flex px-gutter-sm py-gutter-xs rounded-full bg-surface-card text-accent font-label text-label-sm">
                      Multi-Role
                    </span>
                    <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                      expand_more
                    </span>
                  </>
                )}
              </button>

              {roleMenuOpen && verifikatorRoles.length > 1 && (
                <div
                  role="listbox"
                  className="absolute right-0 mt-gutter-xs w-80 rounded-xl bg-surface-card border border-outline shadow-sm p-gutter-xs z-30 flex flex-col gap-gutter-xs"
                >
                  {verifikatorRoles.map((r) => {
                    const active = r.role_name === roleName;
                    return (
                      <button
                        key={r.user_role_id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          switchRole(r.role_name);
                          setRoleMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-gutter-md py-gutter-sm rounded-DEFAULT font-label text-label-md text-left ${
                          active
                            ? 'bg-primary-container text-on-primary-container'
                            : 'hover:bg-surface-muted text-on-surface'
                        }`}
                      >
                        <span>
                          {ROLE_LABELS[r.role_name] || r.role_name}
                          {r.nama_prodi ? ` (${r.nama_prodi})` : ''}
                        </span>
                        {active && (
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            check
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Avatar
              src={AVATAR_DOSEN}
              name={user?.nama_lengkap || 'Validator'}
              sizeClass="w-9 h-9"
            />
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-outline">
          <div className="flex flex-wrap items-center gap-gutter-md flex-1">
            <div className="relative min-w-64 flex-1 max-w-sm">
              <span
                className="material-symbols-outlined text-title-md text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIM atau Nama Mahasiswa..."
                aria-label="Cari NIM atau Nama Mahasiswa"
                className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <select
              aria-label="Filter Semester"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="all">Semua Semester (1–8)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={String(s)}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div
            role="tablist"
            aria-label="Filter Status Validasi"
            className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-DEFAULT bg-surface border border-outline"
          >
            {(
              [
                { id: 'pending', label: 'Menunggu Validasi Saya' },
                { id: 'approved', label: 'Disetujui' },
                { id: 'rejected', label: 'Ditolak' },
              ] as const
            ).map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusTab(tab.id)}
                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md whitespace-nowrap transition-colors duration-150 ${
                    active
                      ? 'bg-accent text-on-accent'
                      : 'text-text-secondary hover:bg-surface-muted'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Split-Screen Content (4:8 grid) */}
      <main className="p-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Pane (4 cols): Submission Queue List */}
        <section aria-label="Daftar Antrean Pengajuan" className="lg:col-span-4 flex flex-col gap-gutter-md">
          {loading ? (
            <div className="rounded-xl bg-surface-card border border-outline p-gutter-xl text-center">
              <p className="font-label text-label-md text-text-muted">Memuat antrean...</p>
            </div>
          ) : queueItems.length === 0 ? (
            <div className="rounded-xl bg-surface-card border border-outline p-gutter-xl text-center flex flex-col gap-gutter-sm">
              <span className="material-symbols-outlined text-display-lg text-text-muted mx-auto" aria-hidden="true">
                inbox
              </span>
              <p className="font-title text-title-md text-on-surface">
                Tidak ada antrean yang cocok
              </p>
              <p className="font-body text-body-sm text-text-muted">
                Belum ada pengajuan pada tab ini atau ubah filter pencarian Anda.
              </p>
            </div>
          ) : (
            queueItems.map((item) => {
              const active = selectedItem?.pengajuan_poin_id === item.pengajuan_poin_id;
              return (
                <button
                  key={item.pengajuan_poin_id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setSelectedId(item.pengajuan_poin_id)}
                  className={`text-left w-full rounded-xl p-gutter-lg flex flex-col gap-gutter-sm transition-colors duration-150 ${
                    active
                      ? 'bg-primary-container border-y border-r border-outline border-l-4 border-l-accent'
                      : 'bg-surface-card border border-outline hover:border-accent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-on-surface">
                        {item.nama_mahasiswa}
                      </span>
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          active ? 'text-accent' : 'text-text-muted'
                        }`}
                      >
                        {item.nim} • {item.nama_prodi}
                      </span>
                    </div>
                    <span
                      className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm tabular-nums whitespace-nowrap ${
                        active
                          ? 'bg-accent text-on-accent'
                          : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      +{Number(item.bobot_poin).toFixed(2)} Poin
                    </span>
                  </div>
                  <p className={`font-body text-body-md text-on-surface ${active ? 'font-medium' : ''}`}>
                    {item.nama_acara}
                  </p>
                  <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
                    <span
                      className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                        active
                          ? 'bg-surface-card text-on-primary-container border border-outline'
                          : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      Sem {item.nomor_semester}
                    </span>
                    <span className="font-label text-label-sm text-text-muted tabular-nums">
                      {formatDateShort(item.create_at)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Right Pane (8 cols): Verification Detail & Document Viewer */}
        {selectedItem && (
          <section
            aria-label="Detail Verifikasi dan Bukti Dokumen"
            className="lg:col-span-8 bg-surface-card border border-outline rounded-xl overflow-hidden flex flex-col"
          >
            {/* Top Student & Activity Header */}
            <div className="p-gutter-xl border-b border-outline flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-start justify-between gap-gutter-lg">
                <div className="flex items-center gap-gutter-lg">
                  <Avatar
                    src={AVATAR_MAHASISWA}
                    name={selectedItem.nama_mahasiswa}
                    sizeClass="w-14 h-14"
                    shapeClass="rounded-xl"
                  />
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h2 className="font-headline text-headline-md text-on-surface">
                        {selectedItem.nama_mahasiswa}
                      </h2>
                      <span className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                        Semester {selectedItem.nomor_semester}
                      </span>
                    </div>
                    <p className="font-mono text-mono-sm text-text-muted tabular-nums">
                      NIM {selectedItem.nim} • Angkatan {selectedItem.tahun_angkatan} •{' '}
                      {selectedItem.nama_prodi}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-xl bg-primary-container border border-accent text-accent font-headline text-title-md tabular-nums whitespace-nowrap">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    workspace_premium
                  </span>
                  <span>{Number(selectedItem.bobot_poin).toFixed(2)} Poin</span>
                </span>
              </div>

              {/* Activity Title & Breadcrumb */}
              <div className="p-gutter-lg rounded-lg bg-surface border border-outline flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-text-secondary">
                  {selectedItem.unsur_nama} › {selectedItem.sub_unsur_nama} ›{' '}
                  {selectedItem.kegiatan_nama} › <strong>{selectedItem.tingkat || 'Umum'}</strong>
                </span>
                <h3 className="font-title text-title-md text-on-surface">
                  {selectedItem.nama_acara}
                </h3>
                <span className="font-mono text-mono-sm text-text-muted">
                  Tanggal Kegiatan: {selectedItem.tanggal_kegiatan}
                </span>
              </div>

              {/* Horizontal 3-Step Approval Progress Bar */}
              <ol aria-label="Progres Validasi" className="grid grid-cols-3 gap-gutter-md pt-gutter-sm">
                {(
                  [
                    { step: 1 as const, label: '1. DPA', tahap: 'dpa' as const },
                    {
                      step: 2 as const,
                      label: '2. Admin Kemahasiswaan',
                      tahap: 'admin_kemahasiswaan' as const,
                    },
                    { step: 3 as const, label: '3. Kaprodi', tahap: 'kaprodi' as const },
                  ] as const
                ).map((st) => {
                  const state = getStepState(selectedItem, st.step);
                  const logEntry = selectedItem.validasi_logs.find(
                    (l) => l.tahap_validasi === st.tahap
                  );

                  return (
                    <li
                      key={st.step}
                      className="flex flex-col items-center text-center gap-gutter-xs"
                    >
                      <div className="w-full flex items-center">
                        <span
                          className={`flex-1 h-0.5 ${
                            st.step === 1
                              ? 'bg-transparent'
                              : state === 'done' || state === 'active'
                              ? 'bg-success'
                              : 'bg-outline'
                          }`}
                          aria-hidden="true"
                        />
                        {state === 'done' ? (
                          <div className="w-8 h-8 rounded-full bg-success-container text-on-success-container border border-success flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                              check
                            </span>
                          </div>
                        ) : state === 'active' ? (
                          <div className="relative w-8 h-8 rounded-full bg-accent text-on-accent ring-4 ring-primary-container flex items-center justify-center shrink-0 font-label text-label-md tabular-nums">
                            {st.step}
                          </div>
                        ) : state === 'rejected' ? (
                          <div className="w-8 h-8 rounded-full bg-error-container text-error-text border border-error flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                              close
                            </span>
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-surface-muted text-on-surface-muted border border-outline flex items-center justify-center shrink-0 font-label text-label-md tabular-nums">
                            {st.step}
                          </div>
                        )}
                        <span
                          className={`flex-1 h-0.5 ${
                            st.step === 3
                              ? 'bg-transparent'
                              : state === 'done'
                              ? 'bg-success'
                              : 'bg-outline'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="font-label text-label-md text-on-surface">{st.label}</span>
                      <span
                        className={`font-label text-label-sm tabular-nums ${
                          state === 'done'
                            ? 'text-on-success-container'
                            : state === 'active'
                            ? 'text-accent'
                            : state === 'rejected'
                            ? 'text-error-text'
                            : 'text-text-muted'
                        }`}
                      >
                        {logEntry
                          ? `${logEntry.hasil_validasi} (${formatDateShort(logEntry.validated_at)})`
                          : state === 'active'
                          ? 'Menunggu Validasi'
                          : 'Menunggu'}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Document Evidence Viewer */}
            <div className="p-gutter-xl flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div
                  role="tablist"
                  aria-label="Dokumen Bukti Pengajuan"
                  className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-DEFAULT bg-surface border border-outline"
                >
                  {selectedItem.bukti_list.map((doc, idx) => {
                    const active = idx === activeDocIdx;
                    return (
                      <button
                        key={doc.bukti_pengajuan_id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveDocIdx(idx)}
                        className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md whitespace-nowrap transition-colors duration-150 ${
                          active
                            ? 'bg-accent text-on-accent'
                            : 'text-text-secondary hover:bg-surface-muted'
                        }`}
                      >
                        {idx + 1}. {doc.nama_dokumen}
                      </button>
                    );
                  })}
                </div>

                {/* Zoom & Download Controls */}
                <div className="inline-flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    aria-label="Perkecil"
                    onClick={() => setZoomPct((z) => Math.max(75, z - 10))}
                    className="w-8 h-8 rounded-DEFAULT border border-outline bg-surface text-on-surface flex items-center justify-center hover:bg-surface-muted"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      zoom_out
                    </span>
                  </button>
                  <span className="px-gutter-sm font-label text-label-md text-text-secondary tabular-nums">
                    {zoomPct}%
                  </span>
                  <button
                    type="button"
                    aria-label="Perbesar"
                    onClick={() => setZoomPct((z) => Math.min(140, z + 10))}
                    className="w-8 h-8 rounded-DEFAULT border border-outline bg-surface text-on-surface flex items-center justify-center hover:bg-surface-muted"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      zoom_in
                    </span>
                  </button>
                  {activeEvidence?.file_url && (
                    <a
                      href={activeEvidence.file_url}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="ml-gutter-xs inline-flex items-center gap-gutter-xs px-gutter-md h-8 rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        download
                      </span>
                      <span>Unduh</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Embedded Real Document Preview Area */}
              <div className="rounded-xl border border-outline bg-surface-muted p-gutter-lg flex items-center justify-center min-h-72 overflow-auto">
                {!activeEvidence ? (
                  <p className="font-body text-body-sm text-text-muted">
                    Tidak ada dokumen terlampir.
                  </p>
                ) : activeEvidence.url_link && !activeEvidence.file_url ? (
                  <div className="w-full max-w-lg rounded-lg bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-sm shadow-sm">
                    <span className="font-label text-label-sm text-text-muted uppercase">
                      Tautan Bukti ({activeEvidence.nama_dokumen})
                    </span>
                    <a
                      href={activeEvidence.url_link}
                      target="_blank"
                      rel="noreferrer"
                      className="font-label text-label-lg text-accent underline break-all"
                    >
                      {activeEvidence.url_link}
                    </a>
                  </div>
                ) : isPdfUrl(activeEvidence.file_url) ? (
                  <iframe
                    src={activeEvidence.file_url!}
                    title={activeEvidence.nama_dokumen}
                    className="w-full h-96 rounded-lg border border-outline bg-white"
                  />
                ) : activeEvidence.file_url ? (
                  <img
                    src={activeEvidence.file_url}
                    alt={activeEvidence.nama_dokumen}
                    style={{ transform: `scale(${zoomPct / 100})` }}
                    className="max-h-96 rounded-lg shadow-sm transition-transform duration-150 object-contain"
                  />
                ) : null}
              </div>

              {/* Collapsible Riwayat Log Validasi */}
              <details className="rounded-xl border border-outline bg-surface p-gutter-lg" open>
                <summary className="cursor-pointer font-label text-label-lg text-on-surface flex items-center justify-between">
                  <span>Riwayat Log Validasi ({selectedItem.validasi_logs.length} Catatan)</span>
                  <span className="material-symbols-outlined text-title-md text-text-muted" aria-hidden="true">
                    expand_more
                  </span>
                </summary>
                <ul className="mt-gutter-md pt-gutter-md border-t border-outline flex flex-col gap-gutter-sm">
                  {selectedItem.validasi_logs.length === 0 ? (
                    <li className="font-body text-body-sm text-text-muted">
                      Belum ada catatan validasi sebelumnya.
                    </li>
                  ) : (
                    selectedItem.validasi_logs.map((log) => (
                      <li
                        key={log.validasi_log_id}
                        className="flex items-center justify-between gap-gutter-md text-body-sm"
                      >
                        <span className="text-on-surface">
                          <strong>{log.validator_nama}</strong> ({log.tahap_validasi}) —{' '}
                          <span className="capitalize">{log.hasil_validasi}</span>
                          {log.alasan_penolakan ? `: "${log.alasan_penolakan}"` : ''}
                        </span>
                        <span className="font-mono text-mono-sm text-text-muted tabular-nums whitespace-nowrap">
                          {formatDateShort(log.validated_at)}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </details>
            </div>

            {/* Sticky Bottom Action Bar */}
            <footer className="sticky bottom-0 z-10 bg-surface-card border-t border-outline px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
              <span className="font-body text-body-sm text-text-muted">
                {canValidateSelected
                  ? 'Penolakan wajib menyertakan alasan tertulis untuk mahasiswa.'
                  : `Status saat ini: ${STATUS_DISPLAY[selectedItem.status_validasi] || selectedItem.status_validasi}`}
              </span>

              {canValidateSelected && (
                <div className="flex items-center gap-gutter-md">
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => setRejectModalOpen(true)}
                    className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-surface-card text-error-text border border-error font-label text-label-lg hover:bg-error-container disabled:opacity-60 transition-colors duration-150 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      close
                    </span>
                    <span>Tolak Pengajuan</span>
                  </button>

                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={handleApprove}
                    className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-success text-on-success font-label text-label-lg hover:opacity-90 disabled:opacity-60 transition-opacity duration-150 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      check_circle
                    </span>
                    <span>
                      {submittingAction
                        ? 'Memproses...'
                        : `Setujui Pengajuan (+${Number(selectedItem.bobot_poin).toFixed(2)} Poin)`}
                    </span>
                  </button>
                </div>
              )}
            </footer>
          </section>
        )}
      </main>

      {/* Rejection Reason Modal */}
      {rejectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-xl"
        >
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
            <header className="flex items-center justify-between gap-gutter-md">
              <h3 id="reject-modal-title" className="font-headline text-headline-md text-on-surface">
                Alasan Penolakan (Wajib)
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setRejectModalOpen(false)}
                className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-text-muted hover:bg-surface-muted"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </header>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="reject-reason-input" className="font-label text-label-md text-on-surface">
                Catatan Perbaikan untuk Mahasiswa
              </label>
              <textarea
                id="reject-reason-input"
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Tuliskan alasan penolakan atau dokumen yang perlu diperbaiki..."
                className="w-full rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md p-gutter-md focus:border-error focus:outline-none focus:ring-1 focus:ring-error"
              />
            </div>
            <footer className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-label text-label-md hover:bg-surface-muted"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={handleConfirmReject}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-error text-on-error font-label text-label-md hover:opacity-90 disabled:opacity-60"
              >
                {submittingAction ? 'Menyimpan...' : 'Konfirmasi Penolakan'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};