import React, { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../context/AuthContext';
import { AVATAR_MAHASISWA } from '../data/initialData';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

interface SemesterApi {
  semester_id: number;
  nomor_semester: number;
  nama_semester: string;
}

interface SyaratDokumenApi {
  rubrik_syarat_dokumen_id: number;
  rubrik_poin: number;
  jenis_dokumen: number;
  nama_dokumen: string;
  tipe_input: 'file' | 'link' | 'file_atau_link';
  is_wajib: boolean;
  keterangan: string | null;
}

interface RubrikPoinApi {
  rubrik_poin_id: number;
  tingkat: string | null;
  peran_capaian: string | null;
  bobot_poin: string;
  syarat_dokumen: SyaratDokumenApi[];
}

interface KegiatanApi {
  kegiatan_id: number;
  nama_kegiatan: string;
  semester_aktif: number[];
  rubrik_list: RubrikPoinApi[];
}

interface SubUnsurApi {
  sub_unsur_id: number;
  nama_sub_unsur: string;
  kegiatan_list: KegiatanApi[];
}

interface UnsurTreeApi {
  unsur_id: number;
  kode_unsur: string;
  nama_unsur: string;
  sub_unsur_list: SubUnsurApi[];
}

interface UploadedDocState {
  file?: File;
  fileName?: string;
  fileSize?: string;
  url?: string;
  mode: 'file' | 'url';
}

export const FormPengajuanScreen: React.FC = () => {
  const { user } = useAuth();
  const { setActiveScreen, pushToast } = useSimAkm();

  const [semesterList, setSemesterList] = useState<SemesterApi[]>([]);
  const [semester, setSemester] = useState<number>(1);
  const [tree, setTree] = useState<UnsurTreeApi[]>([]);
  const [loadingRubrik, setLoadingRubrik] = useState<boolean>(true);

  const [selectedUnsurId, setSelectedUnsurId] = useState<number | null>(null);
  const [selectedSubUnsurId, setSelectedSubUnsurId] = useState<number | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [selectedRubricId, setSelectedRubricId] = useState<number | null>(null);

  const [namaAcara, setNamaAcara] = useState<string>('');
  const [tanggalKegiatan, setTanggalKegiatan] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [docStates, setDocStates] = useState<Record<number, UploadedDocState>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);

  // 1. Ambil daftar Semester 1-8 dari backend
  useEffect(() => {
    api
      .get<SemesterApi[]>('/semester/')
      .then((res) => setSemesterList(res.data))
      .catch(() => {});
  }, []);

  // 2. Ambil pohon rubrik setiap kali semester berubah
  useEffect(() => {
    let active = true;
    setLoadingRubrik(true);

    api
      .get<{ tree: UnsurTreeApi[] }>(`/rubrik/options/?semester=${semester}`)
      .then((res) => {
        if (!active) return;
        const dataTree = res.data.tree || [];
        setTree(dataTree);

        // Set default pilihan pertama yang tersedia
        const firstUnsur = dataTree[0];
        const firstSub = firstUnsur?.sub_unsur_list?.[0];
        const firstAct = firstSub?.kegiatan_list?.[0];
        const firstRub = firstAct?.rubrik_list?.[0];

        setSelectedUnsurId(firstUnsur?.unsur_id ?? null);
        setSelectedSubUnsurId(firstSub?.sub_unsur_id ?? null);
        setSelectedActivityId(firstAct?.kegiatan_id ?? null);
        setSelectedRubricId(firstRub?.rubrik_poin_id ?? null);
        setDocStates({});
      })
      .catch(() => {
        if (active) pushToast('Gagal memuat daftar rubrik kegiatan.', 'error');
      })
      .finally(() => {
        if (active) setLoadingRubrik(false);
      });

    return () => {
      active = false;
    };
  }, [semester]);

  const currentUnsur = useMemo(
    () => tree.find((u) => u.unsur_id === selectedUnsurId) ?? tree[0] ?? null,
    [tree, selectedUnsurId]
  );

  const activeSubUnsurList = useMemo(
    () => currentUnsur?.sub_unsur_list ?? [],
    [currentUnsur]
  );

  const currentSubUnsur = useMemo(
    () =>
      activeSubUnsurList.find((su) => su.sub_unsur_id === selectedSubUnsurId) ??
      activeSubUnsurList[0] ??
      null,
    [activeSubUnsurList, selectedSubUnsurId]
  );

  const activeActivityList = useMemo(
    () => currentSubUnsur?.kegiatan_list ?? [],
    [currentSubUnsur]
  );

  const currentActivity = useMemo(
    () =>
      activeActivityList.find((k) => k.kegiatan_id === selectedActivityId) ??
      activeActivityList[0] ??
      null,
    [activeActivityList, selectedActivityId]
  );

  const activeRubricList = useMemo(
    () => currentActivity?.rubrik_list ?? [],
    [currentActivity]
  );

  const currentRubric = useMemo(
    () =>
      activeRubricList.find((r) => r.rubrik_poin_id === selectedRubricId) ??
      activeRubricList[0] ??
      null,
    [activeRubricList, selectedRubricId]
  );

  const handleUnsurChange = (newUnsurId: number) => {
    setSelectedUnsurId(newUnsurId);
    const nextUnsur = tree.find((u) => u.unsur_id === newUnsurId);
    const nextSub = nextUnsur?.sub_unsur_list?.[0];
    const nextAct = nextSub?.kegiatan_list?.[0];
    const nextRub = nextAct?.rubrik_list?.[0];

    setSelectedSubUnsurId(nextSub?.sub_unsur_id ?? null);
    setSelectedActivityId(nextAct?.kegiatan_id ?? null);
    setSelectedRubricId(nextRub?.rubrik_poin_id ?? null);
    setDocStates({});
  };

  const handleSubUnsurChange = (newSubId: number) => {
    setSelectedSubUnsurId(newSubId);
    const nextSub = activeSubUnsurList.find((su) => su.sub_unsur_id === newSubId);
    const nextAct = nextSub?.kegiatan_list?.[0];
    const nextRub = nextAct?.rubrik_list?.[0];

    setSelectedActivityId(nextAct?.kegiatan_id ?? null);
    setSelectedRubricId(nextRub?.rubrik_poin_id ?? null);
    setDocStates({});
  };

  const handleActivityChange = (newActId: number) => {
    setSelectedActivityId(newActId);
    const nextAct = activeActivityList.find((k) => k.kegiatan_id === newActId);
    const nextRub = nextAct?.rubrik_list?.[0];

    setSelectedRubricId(nextRub?.rubrik_poin_id ?? null);
    setDocStates({});
  };

  const handleRubricChange = (newRubId: number) => {
    setSelectedRubricId(newRubId);
    setDocStates({});
  };

  const handleFilePicked = (syaratId: number, file?: File | null) => {
    if (!file) return;
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setDocStates((prev) => ({
      ...prev,
      [syaratId]: {
        ...(prev[syaratId] ?? { mode: 'file' }),
        mode: 'file',
        file,
        fileName: file.name,
        fileSize: sizeLabel,
      },
    }));
  };

  const handleRemoveFile = (syaratId: number) => {
    setDocStates((prev) => ({
      ...prev,
      [syaratId]: {
        ...(prev[syaratId] ?? { mode: 'file' }),
        file: undefined,
        fileName: undefined,
        fileSize: undefined,
      },
    }));
  };

  const handleModeSwitch = (syaratId: number, mode: 'file' | 'url') => {
    setDocStates((prev) => ({
      ...prev,
      [syaratId]: {
        ...(prev[syaratId] ?? { mode }),
        mode,
      },
    }));
  };

  const handleUrlChange = (syaratId: number, url: string) => {
    setDocStates((prev) => ({
      ...prev,
      [syaratId]: {
        ...(prev[syaratId] ?? { mode: 'url' }),
        mode: 'url',
        url,
      },
    }));
  };

  const requirements = currentRubric?.syarat_dokumen ?? [];

  const isDocFulfilled = (req: SyaratDokumenApi): boolean => {
    const state = docStates[req.rubrik_syarat_dokumen_id];
    if (!state) return false;
    if (req.tipe_input === 'link') {
      return Boolean(state.url && state.url.trim().length > 4);
    }
    if (req.tipe_input === 'file_atau_link' && state.mode === 'url') {
      return Boolean(state.url && state.url.trim().length > 4);
    }
    return Boolean(state.file);
  };

  const fulfilledCount = requirements.filter((req) => isDocFulfilled(req)).length;
  const missingRequired = requirements.filter((req) => req.is_wajib && !isDocFulfilled(req));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRubric) {
      pushToast('Harap pilih kegiatan dan rubrik poin terlebih dahulu.', 'error');
      return;
    }
    if (!namaAcara.trim()) {
      pushToast('Harap lengkapi Nama Acara Spesifik terlebih dahulu.', 'error');
      return;
    }
    if (!tanggalKegiatan) {
      pushToast('Harap pilih Tanggal Kegiatan terlebih dahulu.', 'error');
      return;
    }
    if (missingRequired.length > 0) {
      pushToast(
        `Dokumen wajib belum lengkap: ${missingRequired.map((m) => m.nama_dokumen).join(', ')}.`,
        'error'
      );
      return;
    }

    const semObj = semesterList.find((s) => s.nomor_semester === semester);
    const semesterIdToSend = semObj ? semObj.semester_id : semester;

    const formData = new FormData();
    formData.append('rubrik_poin_id', String(currentRubric.rubrik_poin_id));
    formData.append('semester_id', String(semesterIdToSend));
    formData.append('nama_acara', namaAcara.trim());
    formData.append('tanggal_kegiatan', tanggalKegiatan);

    requirements.forEach((req) => {
      const sid = req.rubrik_syarat_dokumen_id;
      const st = docStates[sid];
      if (!st) return;

      if (req.tipe_input === 'link' || (req.tipe_input === 'file_atau_link' && st.mode === 'url')) {
        if (st.url && st.url.trim()) {
          formData.append(`bukti_link_${sid}`, st.url.trim());
        }
      } else if (st.file) {
        formData.append(`bukti_file_${sid}`, st.file);
      }
    });

    setSubmitting(true);
    try {
      await api.post('/pengajuan/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      pushToast('Pengajuan berhasil dikirim ke DPA untuk diverifikasi!', 'success');
      setActiveScreen('dashboard');
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail || 'Gagal mengirim pengajuan. Periksa kembali isian & file Anda.';
      pushToast(detail, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const kodeTA = user?.mahasiswa_info?.kode_tahun_akademik ?? '2025/2026';

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-md flex-wrap">
          <h1 className="font-headline text-headline-lg text-on-surface whitespace-nowrap">
            Form Pengajuan Kredit Poin Mahasiswa
          </h1>
          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              calendar_today
            </span>
            <span>Pedoman TA {kodeTA}</span>
          </span>
        </div>

        <div className="flex items-center gap-gutter-md shrink-0">
          <NotificationBell />

          <div className="pl-gutter-md border-l border-outline flex items-center gap-gutter-sm shrink-0">
            <Avatar
              src={AVATAR_MAHASISWA}
              name={user?.nama_lengkap ?? 'Mahasiswa'}
              sizeClass="w-9 h-9"
            />
            <div className="hidden xl:flex flex-col min-w-0">
              <span className="font-label text-label-md text-on-surface whitespace-nowrap">
                {user?.nama_lengkap}
              </span>
              <span className="font-label text-label-sm text-text-muted tabular-nums whitespace-nowrap">
                {user?.username}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Form Content (8:4 Asymmetric Grid) */}
      <main className="p-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Main Form (8 Columns) */}
        <form id="pengajuan-form" onSubmit={handleSubmit} className="lg:col-span-8 flex flex-col gap-gutter-xl">
          {/* Section 1: Pilih Semester & Klasifikasi Kegiatan */}
          <section className="bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-xl">
            <header className="flex flex-col gap-gutter-xs border-b border-outline pb-gutter-lg">
              <h2 className="font-headline text-headline-md text-on-surface">
                1. Pilih Semester &amp; Klasifikasi Kegiatan
              </h2>
              <p className="font-body text-body-sm text-text-muted">
                Pilihan klasifikasi disaring otomatis berdasarkan Tahun Akademik {kodeTA} dan semester yang dipilih.
              </p>
            </header>

            {/* Visual Selector for Semester (1 - 8) */}
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-lg text-on-surface">
                Semester Pelaksanaan
              </span>
              <div role="radiogroup" aria-label="Pilih Semester" className="flex flex-wrap items-center gap-gutter-sm">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                  const active = semester === sem;
                  return (
                    <button
                      key={sem}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSemester(sem)}
                      className={`px-gutter-md py-gutter-sm rounded-DEFAULT border font-label text-label-md transition-colors duration-150 whitespace-nowrap ${
                        active
                          ? 'border-accent bg-accent text-on-accent'
                          : 'border-outline bg-surface text-text-secondary hover:bg-surface-muted'
                      }`}
                    >
                      {active ? `Semester ${sem}` : `Sem ${sem}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {loadingRubrik ? (
              <p className="font-body text-body-md text-text-muted">Memuat katalog rubrik Semester {semester}...</p>
            ) : (
              /* Chained Cascading Dropdowns */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="unsur-select" className="font-label text-label-lg text-on-surface">
                    Unsur Kegiatan
                  </label>
                  <select
                    id="unsur-select"
                    value={currentUnsur?.unsur_id ?? ''}
                    onChange={(e) => handleUnsurChange(Number(e.target.value))}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    {tree.map((u) => (
                      <option key={u.unsur_id} value={u.unsur_id}>
                        {u.kode_unsur} - {u.nama_unsur}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="subunsur-select" className="font-label text-label-lg text-on-surface">
                    Sub Unsur
                  </label>
                  <select
                    id="subunsur-select"
                    value={currentSubUnsur?.sub_unsur_id ?? ''}
                    onChange={(e) => handleSubUnsurChange(Number(e.target.value))}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    {activeSubUnsurList.map((su) => (
                      <option key={su.sub_unsur_id} value={su.sub_unsur_id}>
                        {su.nama_sub_unsur}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="kegiatan-select" className="font-label text-label-lg text-on-surface">
                    Nama Kegiatan
                  </label>
                  <select
                    id="kegiatan-select"
                    value={currentActivity?.kegiatan_id ?? ''}
                    onChange={(e) => handleActivityChange(Number(e.target.value))}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    {activeActivityList.length === 0 ? (
                      <option value="">Tidak ada kegiatan tersedia pada semester ini</option>
                    ) : (
                      activeActivityList.map((k) => (
                        <option key={k.kegiatan_id} value={k.kegiatan_id}>
                          {k.nama_kegiatan}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="rubrik-select" className="font-label text-label-lg text-on-surface">
                    Rubrik Poin (Tingkat &amp; Peran/Capaian)
                  </label>
                  <select
                    id="rubrik-select"
                    value={currentRubric?.rubrik_poin_id ?? ''}
                    onChange={(e) => handleRubricChange(Number(e.target.value))}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    {activeRubricList.map((r) => (
                      <option key={r.rubrik_poin_id} value={r.rubrik_poin_id}>
                        {r.tingkat || 'Umum'} - {r.peran_capaian || 'Peserta'} ({Number(r.bobot_poin).toFixed(2)} Poin)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* Section 2: Detail Pelaksanaan Acara */}
          <section className="bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-xl">
            <header className="flex flex-col gap-gutter-xs border-b border-outline pb-gutter-lg">
              <h2 className="font-headline text-headline-md text-on-surface">
                2. Detail Pelaksanaan Acara
              </h2>
              <p className="font-body text-body-sm text-text-muted">
                Lengkapi nama kegiatan sesuai yang tertera pada sertifikat atau surat tugas resmi.
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              <div className="md:col-span-2 flex flex-col gap-gutter-xs">
                <label htmlFor="nama-acara" className="font-label text-label-lg text-on-surface">
                  Nama Acara Spesifik
                </label>
                <input
                  id="nama-acara"
                  type="text"
                  required
                  value={namaAcara}
                  onChange={(e) => setNamaAcara(e.target.value)}
                  placeholder="cth. Lomba Karya Tulis Ilmiah Nasional 2026"
                  className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="tanggal-kegiatan" className="font-label text-label-lg text-on-surface">
                  Tanggal Kegiatan
                </label>
                <input
                  id="tanggal-kegiatan"
                  type="date"
                  required
                  value={tanggalKegiatan}
                  onChange={(e) => setTanggalKegiatan(e.target.value)}
                  className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Unggah Bukti Dokumen (Dinamis sesuai Rubrik) */}
          <section className="bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-xl">
            <header className="flex flex-col gap-gutter-xs border-b border-outline pb-gutter-lg">
              <h2 className="font-headline text-headline-md text-on-surface">
                3. Unggah Bukti Dokumen (Dinamis sesuai Rubrik)
              </h2>
              <p className="font-body text-body-sm text-text-muted">
                Unggah dokumen pendukung yang sah dan terbaca jelas untuk proses verifikasi DPA, Admin, dan Kaprodi.
              </p>
            </header>

            {/* Info Banner */}
            <div role="note" className="rounded-lg bg-primary-container border border-accent p-gutter-lg flex items-start gap-gutter-md">
              <span className="material-symbols-outlined text-title-md text-accent shrink-0" aria-hidden="true">
                info
              </span>
              <p className="font-body text-body-sm text-on-primary-container">
                Persyaratan dokumen di bawah ini dimuat otomatis berdasarkan rubrik{' '}
                <strong>
                  {currentRubric?.tingkat || 'Umum'} - {currentRubric?.peran_capaian || 'Peserta'}
                </strong>
                . Dokumen berlabel <strong>Wajib</strong> harus dilengkapi sebelum pengajuan dikirim ke DPA.
              </p>
            </div>

            {/* Dynamic Upload Cards */}
            <div className="flex flex-col gap-gutter-lg">
              {requirements.map((req, index) => {
                const sid = req.rubrik_syarat_dokumen_id;
                const supportsUrl = req.tipe_input === 'link' || req.tipe_input === 'file_atau_link';
                const supportsBoth = req.tipe_input === 'file_atau_link';
                const defaultMode: 'file' | 'url' = req.tipe_input === 'link' ? 'url' : 'file';
                const state = docStates[sid] ?? { mode: defaultMode };
                const activeMode = req.tipe_input === 'link' ? 'url' : supportsBoth ? state.mode : 'file';
                const hasFile = Boolean(state.file);

                return (
                  <div
                    key={sid}
                    className="rounded-xl border border-outline bg-surface p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className={`material-symbols-outlined text-title-md ${
                            hasFile ? 'text-accent' : 'text-text-secondary'
                          }`}
                          aria-hidden="true"
                        >
                          {supportsUrl ? 'link' : index === 0 ? 'description' : 'assignment'}
                        </span>
                        <span className="font-title text-title-md text-on-surface">
                          {index + 1}. {req.nama_dokumen}
                        </span>
                        <span
                          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${
                            req.is_wajib
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-surface-muted text-on-surface-muted'
                          }`}
                        >
                          {req.is_wajib ? 'Wajib' : 'Opsional'}
                        </span>
                      </div>

                      {supportsBoth && (
                        <div
                          role="tablist"
                          aria-label="Metode bukti dokumentasi"
                          className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-DEFAULT bg-surface-card border border-outline"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeMode === 'file'}
                            onClick={() => handleModeSwitch(sid, 'file')}
                            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-150 ${
                              activeMode === 'file'
                                ? 'bg-accent text-on-accent'
                                : 'text-text-secondary hover:bg-surface-muted'
                            }`}
                          >
                            Upload File
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeMode === 'url'}
                            onClick={() => handleModeSwitch(sid, 'url')}
                            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-150 ${
                              activeMode === 'url'
                                ? 'bg-accent text-on-accent'
                                : 'text-text-secondary hover:bg-surface-muted'
                            }`}
                          >
                            Input URL Link
                          </button>
                        </div>
                      )}
                    </div>

                    {activeMode === 'url' ? (
                      <div className="flex flex-col gap-gutter-xs">
                        <label
                          htmlFor={`url-${sid}`}
                          className="font-label text-label-md text-text-secondary"
                        >
                          Tautan Publikasi / Berita Resmi
                        </label>
                        <input
                          id={`url-${sid}`}
                          type="url"
                          value={state.url ?? ''}
                          onChange={(e) => handleUrlChange(sid, e.target.value)}
                          placeholder="https://..."
                          className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </div>
                    ) : hasFile ? (
                      <div className="rounded-lg bg-surface-card border border-success p-gutter-md flex items-center justify-between gap-gutter-md">
                        <div className="flex items-center gap-gutter-md min-w-0">
                          <div className="w-10 h-10 rounded-DEFAULT bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              picture_as_pdf
                            </span>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-lg text-on-surface truncate">
                              {state.fileName} - {state.fileSize}
                            </span>
                            <span className="font-label text-label-sm text-on-success-container">
                              Berkas siap diunggah
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-gutter-sm shrink-0">
                          <label className="cursor-pointer px-gutter-md py-gutter-xs rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-sm hover:bg-surface-muted transition-colors duration-150">
                            Ganti File
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              className="sr-only"
                              onChange={(e) => handleFilePicked(sid, e.target.files?.[0])}
                            />
                          </label>
                          <button
                            type="button"
                            aria-label={`Hapus file ${state.fileName}`}
                            onClick={() => handleRemoveFile(sid)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT text-error-text hover:bg-error-container transition-colors duration-150"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="rounded-lg border-2 border-dashed border-outline-strong bg-surface-card p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm cursor-pointer hover:border-accent transition-colors duration-150">
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="sr-only"
                          onChange={(e) => handleFilePicked(sid, e.target.files?.[0])}
                        />
                        <div className="w-10 h-10 rounded-full bg-primary-container text-accent flex items-center justify-center">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            cloud_upload
                          </span>
                        </div>
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-lg text-on-surface">
                            Seret &amp; lepas file di sini, atau{' '}
                            <span className="text-accent underline">pilih berkas</span>
                          </span>
                          <span className="font-body text-body-sm text-text-muted">
                            Format PDF/JPG/PNG maks. 5MB
                          </span>
                        </div>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </form>

        {/* Right Sticky Summary Card (4 Columns) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <article className="bg-surface-card text-on-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-xl">
            <header className="border-b border-outline pb-gutter-md">
              <h2 className="font-headline text-headline-md text-on-surface">
                Ringkasan Pengajuan
              </h2>
              <p className="font-body text-body-sm text-text-muted">
                Periksa rincian klasifikasi sebelum dikirim
              </p>
            </header>

            {/* Selected Hierarchy Path */}
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-text-muted uppercase">
                  Jalur Klasifikasi
                </span>
                <p className="font-body text-body-sm text-on-surface leading-relaxed">
                  {currentUnsur?.nama_unsur ?? '-'} › {currentSubUnsur?.nama_sub_unsur ?? '-'} ›{' '}
                  <strong>{currentActivity?.nama_kegiatan ?? '-'}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-outline">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-text-muted">Semester</span>
                  <span className="font-label text-label-md text-on-surface">
                    Semester {semester}
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-text-muted">Tingkat</span>
                  <span className="font-label text-label-md text-on-surface">
                    {currentRubric?.tingkat ?? '-'}
                  </span>
                </div>
                <div className="col-span-2 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-text-muted">
                    Peran / Capaian
                  </span>
                  <span className="font-label text-label-md text-on-surface">
                    {currentRubric?.peran_capaian ?? '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* Prominent Blue Highlight Box */}
            <div className="rounded-xl bg-primary-container border border-accent p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-primary-container">
                  Bobot Poin Rubrik
                </span>
                <span className="font-headline text-headline-lg text-accent tabular-nums">
                  {Number(currentRubric?.bobot_poin ?? 0).toFixed(2)} Poin
                </span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-accent text-on-accent flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  workspace_premium
                </span>
              </div>
            </div>

            {/* Document Completeness Checklist */}
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">
                  Kelengkapan Dokumen
                </span>
                <span className="font-label text-label-md text-accent tabular-nums">
                  {fulfilledCount}/{requirements.length} Dokumen Terpenuhi
                </span>
              </div>

              <ul className="flex flex-col gap-gutter-sm">
                {requirements.map((req) => {
                  const ok = isDocFulfilled(req);
                  return (
                    <li
                      key={req.rubrik_syarat_dokumen_id}
                      className={`flex items-center gap-gutter-sm text-body-sm ${
                        ok
                          ? 'text-on-surface'
                          : req.is_wajib
                          ? 'text-error-text'
                          : 'text-text-muted'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-title-md ${
                          ok
                            ? 'text-success material-symbols-filled'
                            : req.is_wajib
                            ? 'text-error-text'
                            : 'text-text-muted'
                        }`}
                        aria-hidden="true"
                      >
                        {ok ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                      <span>
                        {req.nama_dokumen} ({req.is_wajib ? 'Wajib' : 'Opsional'})
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Action Buttons */}
            <footer className="pt-gutter-md border-t border-outline flex flex-col gap-gutter-sm">
              <button
                type="submit"
                form="pengajuan-form"
                disabled={submitting || !currentRubric}
                className="w-full inline-flex items-center justify-center gap-gutter-sm h-11 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent transition-colors duration-150"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  send
                </span>
                <span>{submitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan ke DPA'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveScreen('dashboard')}
                className="w-full inline-flex items-center justify-center h-10 px-gutter-lg rounded-DEFAULT bg-surface-card text-on-surface border border-outline font-label text-label-lg hover:bg-surface-muted transition-colors duration-150"
              >
                <span>Batal</span>
              </button>
            </footer>
          </article>
        </aside>
      </main>
    </div>
  );
};