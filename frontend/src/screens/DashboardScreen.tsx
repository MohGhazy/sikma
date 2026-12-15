import React, { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../context/AuthContext';
import { AVATAR_DOSEN, AVATAR_MAHASISWA } from '../data/initialData';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

interface RekapSemester {
  semester_id: number;
  nomor_semester: number;
  nama_semester: string;
  total_poin: number;
}

interface DashboardData {
  mahasiswa: {
    nim: string;
    nama_lengkap: string;
    prodi: string;
    kode_tahun_akademik: string;
    tahun_angkatan: number;
    dpa_nama: string;
  };
  ringkasan: {
    total_poin_sah: number;
    minimal_poin_kkn: number;
    persentase_target: number;
    memenuhi_syarat_kkn: boolean;
    jumlah_disetujui: number;
    jumlah_menunggu: number;
    jumlah_ditolak: number;
  };
  rekap_semester: RekapSemester[];
}

interface BuktiItem {
  bukti_pengajuan_id: number;
  nama_dokumen: string;
  file_path: string | null;
  file_url: string | null;
  url_link: string | null;
}

interface ValidasiLogItem {
  validasi_log_id: number;
  tahap_validasi: string;
  hasil_validasi: string;
  alasan_penolakan: string | null;
  validator_nama: string;
  validated_at: string;
}

interface PengajuanApiItem {
  pengajuan_poin_id: number;
  nomor_semester: number;
  nama_semester: string;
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
  bukti_list: BuktiItem[];
  validasi_logs: ValidasiLogItem[];
}

const STATUS_LABEL: Record<string, string> = {
  menunggu_dpa: 'Menunggu DPA',
  menunggu_admin: 'Menunggu Admin',
  menunggu_kaprodi: 'Menunggu Kaprodi',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

export const DashboardScreen: React.FC = () => {
  const { user } = useAuth();
  const { setActiveScreen } = useSimAkm();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [pengajuanList, setPengajuanList] = useState<PengajuanApiItem[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<'all' | number>('all');
  const [detailSubmission, setDetailSubmission] = useState<PengajuanApiItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dashRes, pengRes] = await Promise.all([
          api.get<DashboardData>('/dashboard/mahasiswa/'),
          api.get<PengajuanApiItem[]>('/pengajuan/'),
        ]);
        setDashboard(dashRes.data);
        setPengajuanList(pengRes.data);
      } catch (err: any) {
        setError(
          err?.response?.data?.detail ||
            'Gagal memuat data dashboard mahasiswa. Pastikan server Django berjalan.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const semesterBreakdown = useMemo(() => {
    const totals: Record<number, { poin: number; count: number }> = {};
    for (let i = 1; i <= 8; i++) totals[i] = { poin: 0, count: 0 };

    dashboard?.rekap_semester.forEach((r) => {
      totals[r.nomor_semester] = {
        poin: r.total_poin,
        count: pengajuanList.filter(
          (p) => p.nomor_semester === r.nomor_semester && p.status_validasi === 'disetujui'
        ).length,
      };
    });
    return totals;
  }, [dashboard, pengajuanList]);

  const maxSemPoints = useMemo(() => {
    const vals = Object.values(semesterBreakdown).map((v) => v.poin);
    return Math.max(12, ...vals);
  }, [semesterBreakdown]);

  const displayedRows = useMemo(() => {
    const base =
      selectedSemester === 'all'
        ? pengajuanList
        : pengajuanList.filter((s) => s.nomor_semester === selectedSemester);
    return base.slice(0, 5);
  }, [pengajuanList, selectedSemester]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-gutter-xl min-h-[60vh]">
        <p className="font-label text-label-lg text-text-muted">Memuat data dashboard...</p>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="p-page-margin">
        <div className="rounded-xl bg-error-container border border-error text-on-error-container p-gutter-xl">
          <p className="font-label text-label-lg">{error || 'Data dashboard tidak tersedia.'}</p>
        </div>
      </div>
    );
  }

  const { mahasiswa, ringkasan } = dashboard;
  const targetPoints = ringkasan.minimal_poin_kkn || 48;
  const totalApprovedPoints = ringkasan.total_poin_sah || 0;
  const progressPct = Math.min(100, Math.round(ringkasan.persentase_target));
  const circumference = 213.63;
  const strokeOffset = circumference * (1 - Math.min(1, totalApprovedPoints / targetPoints));

  const semesterCaption =
    selectedSemester === 'all'
      ? `Total kumulatif saat ini: ${totalApprovedPoints.toFixed(2)} Poin (Semester 1–8)`
      : (semesterBreakdown[selectedSemester]?.poin ?? 0) === 0
      ? `Semester ${selectedSemester}: 0.00 Poin (Belum ada kegiatan disetujui)`
      : `Semester ${selectedSemester}: ${semesterBreakdown[selectedSemester].poin.toFixed(
          2
        )} Poin tercapai (${semesterBreakdown[selectedSemester].count} kegiatan disetujui)`;

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-md flex-wrap">
          <h1 className="font-headline text-headline-lg text-on-surface whitespace-nowrap">
            Dashboard Kredit Poin
          </h1>
          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              calendar_today
            </span>
            <span>Pedoman TA {mahasiswa.kode_tahun_akademik}</span>
          </span>
        </div>

        <div className="flex items-center gap-gutter-md shrink-0 flex-wrap">
          <NotificationBell />

          {/* Primary CTA */}
          <button
            type="button"
            onClick={() => setActiveScreen('pengajuan')}
            className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Ajukan Kegiatan Baru</span>
          </button>

          {/* User Profile */}
          <div className="pl-gutter-md border-l border-outline flex items-center gap-gutter-sm shrink-0">
            <Avatar src={AVATAR_MAHASISWA} name={mahasiswa.nama_lengkap} sizeClass="w-9 h-9" />
            <div className="hidden xl:flex flex-col min-w-0">
              <span className="font-label text-label-md text-on-surface whitespace-nowrap">
                {mahasiswa.nama_lengkap}
              </span>
              <span className="font-label text-label-sm text-text-muted tabular-nums whitespace-nowrap">
                {mahasiswa.nim}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Dashboard Content */}
      <main className="p-page-margin flex flex-col gap-gutter-xl">
        {/* Row 1: Top KPI Summary Row (4 Cards) */}
        <section
          aria-label="Ringkasan Kredit Poin"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl items-stretch"
        >
          {/* Card 1 (Highlighted): Circular Progress Ring */}
          <article className="h-full bg-surface-card text-on-surface-card border border-accent rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-14 h-14 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="#E2E8F0" strokeWidth="8" />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                  />
                </svg>
                <span className="absolute font-label text-label-sm text-on-surface tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-accent-container text-on-accent-container font-label text-label-sm tabular-nums whitespace-nowrap">
                {progressPct}% Tercapai
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs min-w-0">
              <p className="font-headline text-headline-md text-on-surface tabular-nums whitespace-nowrap">
                {totalApprovedPoints.toFixed(2)} / {targetPoints.toFixed(2)} Poin
              </p>
              <p className="font-body text-body-sm text-text-muted">
                Target Minimal KKN (Angkatan {mahasiswa.tahun_angkatan})
              </p>
            </div>
          </article>

          {/* Card 2: Menunggu Validasi */}
          <article className="h-full bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex items-start justify-between gap-gutter-md">
              <span className="font-label text-label-lg text-text-secondary">Menunggu Validasi</span>
              <div className="w-10 h-10 rounded-lg bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  hourglass_top
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                {ringkasan.jumlah_menunggu} Pengajuan
              </p>
              <p className="font-body text-body-sm text-text-muted">Sedang ditinjau DPA &amp; Admin</p>
            </div>
          </article>

          {/* Card 3: Disetujui */}
          <article className="h-full bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex items-start justify-between gap-gutter-md">
              <span className="font-label text-label-lg text-text-secondary">Disetujui</span>
              <div className="w-10 h-10 rounded-lg bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  check_circle
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                {ringkasan.jumlah_disetujui} Kegiatan
              </p>
              <p className="font-body text-body-sm text-text-muted">Terverifikasi hingga Kaprodi</p>
            </div>
          </article>

          {/* Card 4: Perlu Perbaikan / Ditolak */}
          <article className="h-full bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex items-start justify-between gap-gutter-md">
              <span className="font-label text-label-lg text-text-secondary">
                Perlu Perbaikan / Ditolak
              </span>
              <div className="w-10 h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  error
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                {ringkasan.jumlah_ditolak} Pengajuan
              </p>
              <p className="font-body text-body-sm text-error-text">Periksa catatan penolakan</p>
            </div>
          </article>
        </section>

        {/* Row 2: Middle Section (7:5 Grid) */}
        <section
          aria-label="Rekapitulasi dan Pembimbing"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch"
        >
          {/* Left Card (7 cols): Rekapitulasi Poin per Semester */}
          <article className="lg:col-span-7 h-full bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-xl">
            <header className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-title-md text-on-surface">
                  Rekapitulasi Poin per Semester (Semester 1 - 8)
                </h2>
                <p className="font-body text-body-sm text-text-muted tabular-nums">
                  {semesterCaption}
                </p>
              </div>

              {/* Clickable Semester Filter Tabs */}
              <div className="self-start">
                <div
                  role="tablist"
                  aria-label="Filter semester"
                  className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-DEFAULT bg-surface border border-outline"
                >
                  <button
                    role="tab"
                    type="button"
                    aria-selected={selectedSemester === 'all'}
                    onClick={() => setSelectedSemester('all')}
                    className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-150 whitespace-nowrap ${
                      selectedSemester === 'all'
                        ? 'bg-accent text-on-accent'
                        : 'text-text-secondary hover:bg-surface-muted'
                    }`}
                  >
                    Semua
                  </button>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                    const active = selectedSemester === sem;
                    return (
                      <button
                        key={sem}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setSelectedSemester(sem)}
                        className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-150 whitespace-nowrap ${
                          active
                            ? 'bg-accent text-on-accent'
                            : 'text-text-secondary hover:bg-surface-muted'
                        }`}
                      >
                        Sem {sem}
                      </button>
                    );
                  })}
                </div>
              </div>
            </header>

            {/* Bar Chart (Semester 1 - 8) */}
            <div className="flex flex-col gap-gutter-sm">
              <div className="h-52 flex items-end justify-between gap-gutter-md pt-gutter-lg px-gutter-sm border-b border-outline">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                  const val = semesterBreakdown[sem]?.poin ?? 0;
                  const heightPx =
                    val > 0 ? Math.max(24, Math.round((val / maxSemPoints) * 150)) : 8;
                  const isSelected = selectedSemester === sem;
                  const barColor =
                    val === 0
                      ? 'bg-outline'
                      : isSelected
                      ? 'bg-accent'
                      : 'bg-primary';

                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => setSelectedSemester(selectedSemester === sem ? 'all' : sem)}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-gutter-xs group focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent rounded"
                    >
                      <span
                        className={`font-label text-label-sm tabular-nums ${
                          val === 0
                            ? 'text-text-muted'
                            : isSelected
                            ? 'text-accent'
                            : 'text-on-surface'
                        }`}
                      >
                        {val.toFixed(2)}
                      </span>
                      <div
                        style={{ height: `${heightPx}px` }}
                        className={`w-full max-w-12 rounded-t-DEFAULT transition-colors duration-150 ${barColor}`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div className="flex items-center justify-between gap-gutter-md px-gutter-sm">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                  const val = semesterBreakdown[sem]?.poin ?? 0;
                  const isSelected = selectedSemester === sem;
                  return (
                    <span
                      key={sem}
                      className={`flex-1 text-center font-label text-label-sm ${
                        isSelected
                          ? 'text-accent'
                          : val > 0
                          ? 'text-text-secondary'
                          : 'text-text-muted'
                      }`}
                    >
                      Sem {sem}
                    </span>
                  );
                })}
              </div>
            </div>
          </article>

          {/* Right Card (5 cols): Dosen Pembimbing Akademik (DPA) & Status */}
          <article className="lg:col-span-5 h-full bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-xl">
            <div className="flex flex-col gap-gutter-lg">
              <header className="flex items-center justify-between gap-gutter-md">
                <h2 className="font-headline text-title-md text-on-surface">
                  Dosen Pembimbing Akademik (DPA) &amp; Status
                </h2>
              </header>

              {/* DPA Profile Block */}
              <div className="p-gutter-lg rounded-lg bg-surface border border-outline flex items-center gap-gutter-lg">
                <Avatar
                  src={AVATAR_DOSEN}
                  name={mahasiswa.dpa_nama}
                  sizeClass="w-16 h-16"
                  shapeClass="rounded-xl"
                />
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <span className="self-start inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                    <span>DPA Aktif</span>
                  </span>
                  <h3 className="font-title text-title-md text-on-surface">
                    {mahasiswa.dpa_nama}
                  </h3>
                  <p className="font-mono text-mono-sm text-text-muted tabular-nums">
                    {user?.mahasiswa_info?.dpa?.username
                      ? `NIDN ${user.mahasiswa_info.dpa.username} • `
                      : ''}
                    {mahasiswa.prodi}
                  </p>
                </div>
              </div>
            </div>

            {/* 3-Stage Approval Flow Mini Horizontal Stepper */}
            <div className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-outline">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">
                  Alur Validasi Berjenjang
                </span>
                <span className="font-label text-label-sm text-text-muted">3 Tahap Persetujuan</span>
              </div>

              <ol className="grid grid-cols-3 gap-gutter-sm items-start">
                <li className="flex flex-col items-center text-center gap-gutter-xs">
                  <div className="w-full flex items-center">
                    <span className="flex-1 h-0.5 bg-transparent" aria-hidden="true" />
                    <div className="w-8 h-8 rounded-full bg-success-container text-on-success-container border border-success flex items-center justify-center shrink-0 font-label text-label-md">
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        check
                      </span>
                    </div>
                    <span className="flex-1 h-0.5 bg-accent" aria-hidden="true" />
                  </div>
                  <span className="font-label text-label-md text-on-surface">1. DPA</span>
                  <span className="font-label text-label-sm text-text-muted">Verifikasi awal</span>
                </li>

                <li className="flex flex-col items-center text-center gap-gutter-xs">
                  <div className="w-full flex items-center">
                    <span className="flex-1 h-0.5 bg-accent" aria-hidden="true" />
                    <div className="w-8 h-8 rounded-full bg-accent text-on-accent flex items-center justify-center shrink-0 font-label text-label-md tabular-nums">
                      2
                    </div>
                    <span className="flex-1 h-0.5 bg-outline" aria-hidden="true" />
                  </div>
                  <span className="font-label text-label-md text-on-surface">
                    2. Admin Kemahasiswaan
                  </span>
                  <span className="font-label text-label-sm text-text-muted">
                    Cek bukti &amp; rubrik
                  </span>
                </li>

                <li className="flex flex-col items-center text-center gap-gutter-xs">
                  <div className="w-full flex items-center">
                    <span className="flex-1 h-0.5 bg-outline" aria-hidden="true" />
                    <div className="w-8 h-8 rounded-full bg-surface-muted text-on-surface-muted border border-outline flex items-center justify-center shrink-0 font-label text-label-md tabular-nums">
                      3
                    </div>
                    <span className="flex-1 h-0.5 bg-transparent" aria-hidden="true" />
                  </div>
                  <span className="font-label text-label-md text-on-surface">3. Kaprodi</span>
                  <span className="font-label text-label-sm text-text-muted">Pengesahan poin</span>
                </li>
              </ol>
            </div>
          </article>
        </section>

        {/* Row 3: Bottom Full-Width Table */}
        <section
          aria-label="Pengajuan Kegiatan Terbaru"
          className="bg-surface-card border border-outline rounded-xl overflow-hidden"
        >
          <div className="px-gutter-xl py-gutter-lg border-b border-outline flex items-center justify-between gap-gutter-md flex-wrap">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-title-md text-on-surface">
                Pengajuan Kegiatan Terbaru
              </h2>
              <p className="font-body text-body-sm text-text-muted">
                Daftar pengajuan kredit poin mahasiswa dan status validasi terkini
              </p>
            </div>
            <div className="flex items-center gap-gutter-md">
              <span className="font-label text-label-md text-text-secondary tabular-nums">
                Menampilkan {displayedRows.length} pengajuan terbaru
              </span>
              <button
                type="button"
                onClick={() => setActiveScreen('riwayat')}
                className="font-label text-label-md text-accent hover:underline"
              >
                Lihat Semua
              </button>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface border-b border-outline">
                <tr>
                  <th scope="col" className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary">
                    Nama Acara &amp; Kegiatan
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Semester
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Tanggal
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Bobot Poin
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Status Validasi
                  </th>
                  <th scope="col" className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {displayedRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-xl py-gutter-xl text-center">
                      <p className="font-body text-body-md text-text-muted">
                        Belum ada pengajuan kegiatan pada semester ini.
                      </p>
                    </td>
                  </tr>
                ) : (
                  displayedRows.map((row) => {
                    const isRejected = row.status_validasi === 'ditolak';
                    const isApproved = row.status_validasi === 'disetujui';
                    return (
                      <tr
                        key={row.pengajuan_poin_id}
                        className={`transition-colors duration-150 ${
                          isRejected ? 'bg-error-container' : 'hover:bg-surface'
                        }`}
                      >
                        <td className="px-gutter-xl py-gutter-lg">
                          <div className="flex flex-col gap-gutter-xs">
                            <span className="font-label text-label-lg text-on-surface">
                              {row.nama_acara}
                            </span>
                            <span
                              className={`font-body text-body-sm ${
                                isRejected ? 'text-on-error-container' : 'text-text-muted'
                              }`}
                            >
                              Kategori: {row.unsur_nama}
                              {row.peran_capaian ? ` • ${row.peran_capaian}` : ''}
                            </span>
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-lg">
                          <span
                            className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-md whitespace-nowrap ${
                              isRejected
                                ? 'bg-surface-card text-on-surface border border-outline'
                                : 'bg-primary-container text-on-primary-container'
                            }`}
                          >
                            Sem {row.nomor_semester}
                          </span>
                        </td>
                        <td
                          className={`px-gutter-lg py-gutter-lg font-body text-body-md tabular-nums whitespace-nowrap ${
                            isRejected ? 'text-on-error-container' : 'text-text-secondary'
                          }`}
                        >
                          {row.tanggal_kegiatan}
                        </td>
                        <td className="px-gutter-lg py-gutter-lg font-label text-label-lg text-on-surface tabular-nums whitespace-nowrap">
                          {Number(row.bobot_poin).toFixed(2)}
                        </td>
                        <td className="px-gutter-lg py-gutter-lg">
                          {isRejected ? (
                            <div className="relative inline-flex items-center gap-gutter-sm">
                              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-card text-error-text border border-error font-label text-label-md whitespace-nowrap">
                                <span className="w-1.5 h-1.5 rounded-full bg-error" aria-hidden="true" />
                                <span>Ditolak</span>
                              </span>
                              <button
                                type="button"
                                aria-label="Lihat alasan penolakan"
                                onClick={() => setDetailSubmission(row)}
                                className="group relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-card text-error-text border border-error hover:bg-error hover:text-on-primary transition-colors duration-150"
                              >
                                <span
                                  className="material-symbols-outlined material-symbols-filled text-body-md"
                                  aria-hidden="true"
                                >
                                  error
                                </span>
                                <span
                                  role="tooltip"
                                  className="hidden group-hover:block group-focus-visible:block absolute bottom-full left-1/2 -translate-x-1/2 mb-gutter-sm w-64 p-gutter-md rounded-lg bg-primary text-on-primary font-body text-body-sm text-left shadow-sm z-30 pointer-events-none"
                                >
                                  Alasan Penolakan:{' '}
                                  {row.alasan_penolakan_terakhir || 'Periksa catatan validator.'}
                                </span>
                              </button>
                            </div>
                          ) : isApproved ? (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                              <span>Disetujui</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-md whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
                              <span>{STATUS_LABEL[row.status_validasi] || row.status_validasi}</span>
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-xl py-gutter-lg text-right">
                          <button
                            type="button"
                            onClick={() => setDetailSubmission(row)}
                            className="inline-flex items-center justify-center px-gutter-lg py-gutter-xs rounded-DEFAULT bg-surface-card text-on-surface border border-outline font-label text-label-md hover:bg-surface-muted transition-colors duration-150"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Submission Detail Modal */}
      {detailSubmission && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="w-full max-w-xl rounded-xl bg-surface-card border border-outline shadow-sm overflow-hidden flex flex-col max-h-[90vh]">
            <header className="px-gutter-xl py-gutter-lg border-b border-outline flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h3 id="detail-modal-title" className="font-headline text-headline-md text-on-surface">
                  Detail Pengajuan Kredit Poin
                </h3>
                <span className="font-mono text-mono-sm text-text-muted">
                  Semester {detailSubmission.nomor_semester} • {detailSubmission.tanggal_kegiatan}
                </span>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setDetailSubmission(null)}
                className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-text-muted hover:bg-surface-muted"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </header>

            <div className="p-gutter-xl overflow-y-auto flex flex-col gap-gutter-lg">
              <div className="rounded-lg bg-surface border border-outline p-gutter-lg flex items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-text-muted">
                    {detailSubmission.unsur_nama} › {detailSubmission.sub_unsur_nama}
                  </span>
                  <h4 className="font-title text-title-md text-on-surface">
                    {detailSubmission.nama_acara}
                  </h4>
                  <span className="font-body text-body-sm text-text-secondary">
                    {detailSubmission.tingkat || '-'} — {detailSubmission.peran_capaian || '-'}
                  </span>
                </div>
                <span className="px-gutter-md py-gutter-xs rounded-lg bg-primary-container text-accent font-headline text-title-md tabular-nums shrink-0">
                  +{Number(detailSubmission.bobot_poin).toFixed(2)} Poin
                </span>
              </div>

              {detailSubmission.status_validasi === 'ditolak' && (
                <div className="rounded-lg bg-error-container border border-error p-gutter-lg flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-error-container">
                    Catatan Penolakan Validator
                  </span>
                  <p className="font-body text-body-sm text-on-error-container">
                    {detailSubmission.alasan_penolakan_terakhir || 'Periksa catatan validator.'}
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">
                  Dokumen Pendukung ({detailSubmission.bukti_list.length})
                </span>
                {detailSubmission.bukti_list.length === 0 ? (
                  <p className="font-body text-body-sm text-text-muted">
                    Belum ada dokumen pendukung.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-gutter-xs">
                    {detailSubmission.bukti_list.map((b) => (
                      <li
                        key={b.bukti_pengajuan_id}
                        className="rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
                      >
                        <span className="font-label text-label-md text-on-surface truncate">
                          {b.nama_dokumen}
                        </span>
                        {b.file_url ? (
                          <a
                            href={b.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-label text-label-sm text-accent hover:underline shrink-0"
                          >
                            Lihat File
                          </a>
                        ) : b.url_link ? (
                          <a
                            href={b.url_link}
                            target="_blank"
                            rel="noreferrer"
                            className="font-label text-label-sm text-accent hover:underline shrink-0"
                          >
                            Buka Link
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {detailSubmission.validasi_logs.length > 0 && (
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface">
                    Riwayat Log Validasi
                  </span>
                  <ul className="flex flex-col gap-gutter-xs">
                    {detailSubmission.validasi_logs.map((l) => (
                      <li
                        key={l.validasi_log_id}
                        className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md text-body-sm"
                      >
                        <span className="text-on-surface">
                          <strong>{l.validator_nama}</strong> ({l.tahap_validasi}) —{' '}
                          {l.hasil_validasi}
                          {l.alasan_penolakan ? `: ${l.alasan_penolakan}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <footer className="px-gutter-xl py-gutter-lg border-t border-outline bg-surface flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setDetailSubmission(null)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-label text-label-md hover:bg-surface-muted"
              >
                Tutup
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};