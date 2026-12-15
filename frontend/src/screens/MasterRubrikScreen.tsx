import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

type ConfigTab = 'hierarki' | 'dokumen' | 'tahun';

interface TahunAkademikApi {
  tahun_akademik_id: number;
  kode_tahun_akademik: string;
  tahun_angkatan: number;
  minimal_poin_kkn: string;
  nomor_sk_pedoman: string | null;
  status: string;
}

interface JenisDokumenApi {
  jenis_dokumen_id: number;
  nama_dokumen: string;
  tipe_input: 'file' | 'link' | 'file_atau_link';
  status: string;
}

interface SyaratDokumenApi {
  rubrik_syarat_dokumen_id: number;
  rubrik_poin: number;
  jenis_dokumen: number;
  nama_dokumen: string;
  tipe_input: string;
  is_wajib: boolean;
}

interface RubrikPoinApi {
  rubrik_poin_id: number;
  kegiatan: number;
  tingkat: string | null;
  peran_capaian: string | null;
  bobot_poin: string;
  status: string;
  syarat_dokumen: SyaratDokumenApi[];
}

interface KegiatanApi {
  kegiatan_id: number;
  sub_unsur: number;
  nama_kegiatan: string;
  status: string;
  semester_aktif: number[];
  rubrik_list: RubrikPoinApi[];
}

interface SubUnsurApi {
  sub_unsur_id: number;
  unsur: number;
  nama_sub_unsur: string;
  status: string;
  kegiatan_list: KegiatanApi[];
}

interface UnsurTreeApi {
  unsur_id: number;
  tahun_akademik: number;
  kode_unsur: string;
  nama_unsur: string;
  status: string;
  sub_unsur_list: SubUnsurApi[];
}

export const MasterRubrikScreen: React.FC = () => {
  const { pushToast } = useSimAkm();

  const [activeTab, setActiveTab] = useState<ConfigTab>('hierarki');
  const [academicYears, setAcademicYears] = useState<TahunAkademikApi[]>([]);
  const [selectedTaId, setSelectedTaId] = useState<number | null>(null);
  const [rubricTree, setRubricTree] = useState<UnsurTreeApi[]>([]);
  const [documentTypes, setDocumentTypes] = useState<JenisDokumenApi[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [selectedUnsurId, setSelectedUnsurId] = useState<number | null>(null);
  const [selectedSubUnsurId, setSelectedSubUnsurId] = useState<number | null>(null);
  const [expandedActivityIds, setExpandedActivityIds] = useState<Record<number, boolean>>({});

  // Modal: Unsur
  const [unsurModalOpen, setUnsurModalOpen] = useState(false);
  const [newUnsurKode, setNewUnsurKode] = useState('U3');
  const [newUnsurNama, setNewUnsurNama] = useState('');
  const [editUnsurTarget, setEditUnsurTarget] = useState<{ id: number; nama: string } | null>(null);

  // Modal: Sub Unsur (BARU)
  const [subUnsurModalUnsur, setSubUnsurModalUnsur] = useState<{ id: number; nama: string } | null>(null);
  const [newSubUnsurNama, setNewSubUnsurNama] = useState('');

  // Modal: Kegiatan
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [newActivityName, setNewActivityName] = useState('');

  // Modal: Rubrik Poin & Syarat Dokumen
  const [rubricModalContext, setRubricModalContext] = useState<{
    activityId: number;
    row?: RubrikPoinApi;
  } | null>(null);
  const [rubTingkat, setRubTingkat] = useState('');
  const [rubPeran, setRubPeran] = useState('');
  const [rubPoin, setRubPoin] = useState('1.00');
  const [rubSelectedDocs, setRubSelectedDocs] = useState<
    Record<number, { selected: boolean; wajib: boolean }>
  >({});

  // Modal: Jenis Dokumen
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [newDocName, setNewDocName] = useState('');
  const [newDocTipe, setNewDocTipe] = useState<'file' | 'link' | 'file_atau_link'>('file');

  // Modal: Tahun Akademik Baru (BARU)
  const [taModalOpen, setTaModalOpen] = useState(false);
  const [newTaKode, setNewTaKode] = useState('2026/2027');
  const [newTaAngkatan, setNewTaAngkatan] = useState('2026');
  const [newTaMinPoin, setNewTaMinPoin] = useState('48.00');
  const [newTaSk, setNewTaSk] = useState('');

  const fetchBaseData = useCallback(async () => {
    try {
      const [taRes, dokRes] = await Promise.all([
        api.get<TahunAkademikApi[]>('/tahun-akademik/'),
        api.get<JenisDokumenApi[]>('/jenis-dokumen/'),
      ]);
      setAcademicYears(taRes.data);
      setDocumentTypes(dokRes.data);
      if (taRes.data.length > 0) {
        setSelectedTaId((prev) => prev ?? taRes.data[0].tahun_akademik_id);
      }
    } catch {
      pushToast('Gagal memuat data Tahun Akademik & Jenis Dokumen.', 'error');
    }
  }, []);

  const fetchTree = useCallback(async (taId: number) => {
    setLoading(true);
    try {
      const res = await api.get<{ tree: UnsurTreeApi[] }>(
        `/rubrik/options/?tahun_akademik_id=${taId}`
      );
      const tree = res.data.tree || [];
      setRubricTree(tree);
      if (tree.length > 0) {
        setSelectedUnsurId((prev) =>
          tree.some((u) => u.unsur_id === prev) ? prev : tree[0].unsur_id
        );
        const firstSub = tree[0].sub_unsur_list[0];
        if (firstSub) {
          setSelectedSubUnsurId((prev) => {
            const existsInTree = tree.some((u) =>
              u.sub_unsur_list.some((su) => su.sub_unsur_id === prev)
            );
            return existsInTree ? prev : firstSub.sub_unsur_id;
          });
          if (firstSub.kegiatan_list[0]) {
            setExpandedActivityIds((prev) => ({
              ...prev,
              [firstSub.kegiatan_list[0].kegiatan_id]: true,
            }));
          }
        }
      } else {
        setSelectedUnsurId(null);
        setSelectedSubUnsurId(null);
      }
    } catch {
      pushToast('Gagal memuat hierarki rubrik.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBaseData();
  }, [fetchBaseData]);

  useEffect(() => {
    if (selectedTaId !== null) {
      fetchTree(selectedTaId);
    }
  }, [selectedTaId, fetchTree]);

  const selectedUnsur = useMemo(
    () => rubricTree.find((u) => u.unsur_id === selectedUnsurId) ?? rubricTree[0] ?? null,
    [rubricTree, selectedUnsurId]
  );

  const selectedSubUnsur = useMemo(
    () =>
      selectedUnsur?.sub_unsur_list.find((su) => su.sub_unsur_id === selectedSubUnsurId) ??
      selectedUnsur?.sub_unsur_list[0] ??
      null,
    [selectedUnsur, selectedSubUnsurId]
  );

  const toggleExpandActivity = (actId: number) => {
    setExpandedActivityIds((prev) => ({ ...prev, [actId]: !prev[actId] }));
  };

  // --- ACTIONS API ---

  const handleCloneFromPrevious = async () => {
    if (!selectedTaId || academicYears.length < 2) {
      pushToast('Minimal dibutuhkan 2 Tahun Akademik untuk menyalin pedoman.', 'info');
      return;
    }
    const otherTa = academicYears.find((y) => y.tahun_akademik_id !== selectedTaId);
    if (!otherTa) return;
    try {
      const res = await api.post(`/tahun-akademik/${selectedTaId}/clone/`, {
        source_tahun_akademik_id: otherTa.tahun_akademik_id,
      });
      pushToast(res.data.detail || 'Pedoman berhasil disalin!', 'success');
      fetchTree(selectedTaId);
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menyalin pedoman.', 'error');
    }
  };

  const handleCreateTahunAkademik = async () => {
    if (!newTaKode.trim() || !newTaAngkatan.trim()) {
      pushToast('Kode Tahun Akademik dan Tahun Angkatan wajib diisi.', 'error');
      return;
    }
    try {
      const res = await api.post<TahunAkademikApi>('/tahun-akademik/', {
        kode_tahun_akademik: newTaKode.trim(),
        tahun_angkatan: Number(newTaAngkatan),
        minimal_poin_kkn: (parseFloat(newTaMinPoin) || 48).toFixed(2),
        nomor_sk_pedoman: newTaSk.trim() || null,
      });
      pushToast(`Tahun Akademik ${res.data.kode_tahun_akademik} berhasil ditambahkan.`, 'success');
      setTaModalOpen(false);
      setNewTaSk('');
      await fetchBaseData();
      setSelectedTaId(res.data.tahun_akademik_id);
    } catch (err: any) {
      pushToast(
        err?.response?.data?.detail || 'Gagal menambahkan Tahun Akademik (pastikan kode/angkatan belum ada).',
        'error'
      );
    }
  };

  const handleCreateUnsur = async () => {
    if (!selectedTaId || !newUnsurNama.trim()) return;
    try {
      await api.post('/unsur/', {
        tahun_akademik: selectedTaId,
        kode_unsur: newUnsurKode.trim(),
        nama_unsur: newUnsurNama.trim(),
      });
      pushToast('Unsur baru berhasil ditambahkan.', 'success');
      setNewUnsurNama('');
      setUnsurModalOpen(false);
      fetchTree(selectedTaId);
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menambahkan unsur.', 'error');
    }
  };

  const handleUpdateUnsurName = async () => {
    if (!editUnsurTarget || !selectedTaId) return;
    try {
      await api.patch(`/unsur/${editUnsurTarget.id}/`, { nama_unsur: editUnsurTarget.nama });
      pushToast('Nama unsur berhasil diperbarui.', 'success');
      setEditUnsurTarget(null);
      fetchTree(selectedTaId);
    } catch {
      pushToast('Gagal memperbarui nama unsur.', 'error');
    }
  };

  const handleCreateSubUnsur = async () => {
    if (!subUnsurModalUnsur || !selectedTaId || !newSubUnsurNama.trim()) return;
    try {
      const res = await api.post('/sub-unsur/', {
        unsur: subUnsurModalUnsur.id,
        nama_sub_unsur: newSubUnsurNama.trim(),
      });
      pushToast('Sub Unsur baru berhasil ditambahkan.', 'success');
      setNewSubUnsurNama('');
      setSubUnsurModalUnsur(null);
      setSelectedUnsurId(subUnsurModalUnsur.id);
      setSelectedSubUnsurId(res.data.sub_unsur_id);
      fetchTree(selectedTaId);
    } catch {
      pushToast('Gagal menambahkan Sub Unsur.', 'error');
    }
  };

  const handleCreateActivity = async () => {
    if (!selectedSubUnsur || !selectedTaId || !newActivityName.trim()) return;
    try {
      const res = await api.post('/kegiatan/', {
        sub_unsur: selectedSubUnsur.sub_unsur_id,
        nama_kegiatan: newActivityName.trim(),
      });
      const newId = res.data.kegiatan_id;
      setExpandedActivityIds((prev) => ({ ...prev, [newId]: true }));
      pushToast('Kegiatan baru ditambahkan. Klik chip Semester 1–8 untuk mengaktifkannya.', 'success');
      setNewActivityName('');
      setActivityModalOpen(false);
      fetchTree(selectedTaId);
    } catch {
      pushToast('Gagal menambahkan kegiatan.', 'error');
    }
  };

  const handleToggleSemester = async (kegiatanId: number, nomorSemester: number) => {
    try {
      const res = await api.post<{ semester_aktif: number[] }>(
        `/kegiatan/${kegiatanId}/toggle-semester/`,
        { nomor_semester: nomorSemester }
      );
      setRubricTree((prev) =>
        prev.map((u) => ({
          ...u,
          sub_unsur_list: u.sub_unsur_list.map((su) => ({
            ...su,
            kegiatan_list: su.kegiatan_list.map((k) =>
              k.kegiatan_id === kegiatanId ? { ...k, semester_aktif: res.data.semester_aktif } : k
            ),
          })),
        }))
      );
    } catch {
      pushToast('Gagal mengubah pemetaan semester.', 'error');
    }
  };

  const handleDeleteActivity = async (kegiatanId: number) => {
    if (!selectedTaId) return;
    try {
      await api.delete(`/kegiatan/${kegiatanId}/`);
      pushToast('Kegiatan berhasil dinonaktifkan (soft delete).', 'info');
      fetchTree(selectedTaId);
    } catch {
      pushToast('Gagal menghapus kegiatan.', 'error');
    }
  };

  const openAddRubricModal = (activityId: number) => {
    setRubTingkat('');
    setRubPeran('');
    setRubPoin('1.00');
    const initDocs: Record<number, { selected: boolean; wajib: boolean }> = {};
    if (documentTypes[0]) {
      initDocs[documentTypes[0].jenis_dokumen_id] = { selected: true, wajib: true };
    }
    setRubSelectedDocs(initDocs);
    setRubricModalContext({ activityId });
  };

  const openEditRubricModal = (activityId: number, row: RubrikPoinApi) => {
    setRubTingkat(row.tingkat || '');
    setRubPeran(row.peran_capaian || '');
    setRubPoin(Number(row.bobot_poin).toFixed(2));
    const map: Record<number, { selected: boolean; wajib: boolean }> = {};
    row.syarat_dokumen.forEach((d) => {
      map[d.jenis_dokumen] = { selected: true, wajib: d.is_wajib };
    });
    setRubSelectedDocs(map);
    setRubricModalContext({ activityId, row });
  };

  const handleSaveRubricModal = async () => {
    if (!rubricModalContext || !selectedTaId) return;
    const poinNum = Math.max(0.1, parseFloat(rubPoin) || 1.0);
    const payload = {
      tingkat: rubTingkat.trim() || null,
      peran_capaian: rubPeran.trim() || null,
      bobot_poin: poinNum.toFixed(2),
    };

    try {
      let rubrikId: number;
      if (rubricModalContext.row) {
        rubrikId = rubricModalContext.row.rubrik_poin_id;
        await api.patch(`/rubrik-poin/${rubrikId}/`, payload);
      } else {
        const res = await api.post('/rubrik-poin/', {
          kegiatan: rubricModalContext.activityId,
          ...payload,
        });
        rubrikId = res.data.rubrik_poin_id;
      }

      // Sinkronkan seluruh syarat dokumen (berlaku untuk tambah maupun edit)
      const syaratPayload = documentTypes
        .filter((dt) => rubSelectedDocs[dt.jenis_dokumen_id]?.selected)
        .map((dt) => ({
          jenis_dokumen_id: dt.jenis_dokumen_id,
          is_wajib: rubSelectedDocs[dt.jenis_dokumen_id]?.wajib ?? true,
        }));

      await api.put(`/rubrik-poin/${rubrikId}/syarat-dokumen/`, { syarat: syaratPayload });

      pushToast('Baris rubrik poin & syarat dokumen berhasil disimpan.', 'success');
      setRubricModalContext(null);
      fetchTree(selectedTaId);
    } catch {
      pushToast('Gagal menyimpan baris rubrik poin.', 'error');
    }
  };

  const handleDeleteRubricRow = async (rubrikId: number) => {
    if (!selectedTaId) return;
    try {
      await api.delete(`/rubrik-poin/${rubrikId}/`);
      pushToast('Baris rubrik berhasil dihapus (soft delete).', 'info');
      fetchTree(selectedTaId);
    } catch {
      pushToast('Gagal menghapus baris rubrik.', 'error');
    }
  };

  const handleCreateDocType = async () => {
    if (!newDocName.trim()) return;
    try {
      await api.post('/jenis-dokumen/', {
        nama_dokumen: newDocName.trim(),
        tipe_input: newDocTipe,
      });
      pushToast('Jenis dokumen baru berhasil ditambahkan.', 'success');
      setNewDocName('');
      setDocModalOpen(false);
      fetchBaseData();
    } catch {
      pushToast('Gagal menambahkan jenis dokumen.', 'error');
    }
  };

  const handleUpdateMinPoin = async (taId: number, value: number) => {
    try {
      await api.patch(`/tahun-akademik/${taId}/`, { minimal_poin_kkn: value.toFixed(2) });
      setAcademicYears((prev) =>
        prev.map((y) =>
          y.tahun_akademik_id === taId ? { ...y, minimal_poin_kkn: value.toFixed(2) } : y
        )
      );
      pushToast('Minimal poin KKN berhasil diperbarui.', 'success');
    } catch {
      pushToast('Gagal memperbarui minimal poin KKN.', 'error');
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Control Bar */}
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin pt-gutter-xl pb-0 flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Konfigurasi Rubrik &amp; Pedoman Poin
            </h1>
            <p className="font-body text-body-sm text-text-muted">
              Kelola hierarki unsur, sub unsur, pemetaan semester 1–8, bobot poin, dan syarat dokumen per tahun akademik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-md">
            <select
              aria-label="Pilih Tahun Akademik"
              value={selectedTaId ?? ''}
              onChange={(e) => setSelectedTaId(Number(e.target.value))}
              className="h-10 rounded-DEFAULT border border-accent bg-primary-container text-on-primary-container font-label text-label-md px-gutter-md focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              {academicYears.map((y) => (
                <option key={y.tahun_akademik_id} value={y.tahun_akademik_id}>
                  TA {y.kode_tahun_akademik} (Angkatan {y.tahun_angkatan} — Min. {Number(y.minimal_poin_kkn)} Poin)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCloneFromPrevious}
              className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-surface-card text-on-surface border border-outline font-label text-label-md hover:bg-surface-muted transition-colors duration-150 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                content_copy
              </span>
              <span>Salin Pedoman dari Tahun Sebelumnya</span>
            </button>

            <button
              type="button"
              onClick={() => setUnsurModalOpen(true)}
              className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors duration-150 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
              <span>Tambah Unsur Baru</span>
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div
          role="tablist"
          aria-label="Bagian Konfigurasi Pedoman"
          className="flex items-center gap-gutter-xl border-t border-outline pt-gutter-sm overflow-x-auto"
        >
          {(
            [
              { id: 'hierarki', label: 'Hierarki Rubrik Poin' },
              { id: 'dokumen', label: 'Master Jenis Dokumen' },
              { id: 'tahun', label: 'Pengaturan Tahun Akademik' },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`pb-gutter-md border-b-2 font-label text-label-lg whitespace-nowrap transition-colors ${
                  active
                    ? 'border-accent text-accent'
                    : 'border-transparent text-text-secondary hover:text-on-surface'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {activeTab === 'hierarki' && (
        <main className="p-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Panel (4 cols): Unsur & Sub Unsur Tree */}
          <aside
            aria-label="Pohon Unsur dan Sub Unsur"
            className="lg:col-span-4 bg-surface-card border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline">
              <h2 className="font-headline text-title-md text-on-surface">
                Struktur Unsur &amp; Sub Unsur
              </h2>
              <span className="font-label text-label-sm text-text-muted">
                {rubricTree.length} Unsur
              </span>
            </div>

            {loading ? (
              <p className="font-body text-body-sm text-text-muted">Memuat pohon rubrik...</p>
            ) : rubricTree.length === 0 ? (
              <div className="p-gutter-md text-center flex flex-col gap-gutter-sm">
                <p className="font-body text-body-sm text-text-muted">
                  Belum ada Unsur pada Tahun Akademik ini. Klik <strong>Tambah Unsur Baru</strong> atau <strong>Salin Pedoman</strong>.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {rubricTree.map((unsur, idx) => (
                  <details
                    key={unsur.unsur_id}
                    open={idx === 0 || unsur.unsur_id === selectedUnsur?.unsur_id}
                    className="rounded-lg border border-outline bg-surface overflow-hidden"
                  >
                    <summary className="cursor-pointer px-gutter-md py-gutter-md flex items-center justify-between gap-gutter-sm bg-surface-card hover:bg-surface-muted transition-colors duration-150">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span className="w-2 h-2 rounded-full shrink-0 bg-success" />
                        <span className="font-label text-label-lg text-on-surface truncate">
                          {unsur.kode_unsur}: {unsur.nama_unsur}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Edit ${unsur.nama_unsur}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setEditUnsurTarget({ id: unsur.unsur_id, nama: unsur.nama_unsur });
                        }}
                        className="text-text-muted hover:text-accent shrink-0"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          edit
                        </span>
                      </button>
                    </summary>

                    <div className="p-gutter-xs flex flex-col gap-gutter-xs border-t border-outline bg-surface">
                      {unsur.sub_unsur_list.map((sub) => {
                        const isSelected = selectedSubUnsur?.sub_unsur_id === sub.sub_unsur_id;
                        return (
                          <button
                            key={sub.sub_unsur_id}
                            type="button"
                            onClick={() => {
                              setSelectedUnsurId(unsur.unsur_id);
                              setSelectedSubUnsurId(sub.sub_unsur_id);
                              if (sub.kegiatan_list[0]) {
                                setExpandedActivityIds((prev) => ({
                                  ...prev,
                                  [sub.kegiatan_list[0].kegiatan_id]: true,
                                }));
                              }
                            }}
                            className={`w-full px-gutter-md py-gutter-sm rounded-DEFAULT flex items-center justify-between gap-gutter-sm text-left transition-colors ${
                              isSelected
                                ? 'bg-primary-container text-on-primary-container'
                                : 'hover:bg-surface-muted text-on-surface'
                            }`}
                          >
                            <div className="flex items-center gap-gutter-sm min-w-0">
                              <span className="w-2 h-2 rounded-full shrink-0 bg-success" />
                              <span
                                className={`truncate ${
                                  isSelected
                                    ? 'font-label text-label-md'
                                    : 'font-body text-body-sm'
                                }`}
                              >
                                {sub.nama_sub_unsur}
                              </span>
                            </div>
                          </button>
                        );
                      })}

                      {/* Tombol Tambah Sub Unsur */}
                      <button
                        type="button"
                        onClick={() => {
                          setNewSubUnsurNama('');
                          setSubUnsurModalUnsur({ id: unsur.unsur_id, nama: unsur.nama_unsur });
                        }}
                        className="w-full px-gutter-md py-gutter-xs rounded-DEFAULT text-left font-label text-label-sm text-accent hover:bg-primary-container/60 flex items-center gap-gutter-xs mt-1"
                      >
                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                          add
                        </span>
                        <span>Tambah Sub Unsur</span>
                      </button>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </aside>

          {/* Right Panel (8 cols): Daftar Kegiatan, Semester & Rubrik Poin */}
          <section
            aria-label="Daftar Kegiatan dan Rubrik Poin"
            className="lg:col-span-8 flex flex-col gap-gutter-lg"
          >
            {/* Sub Unsur Header */}
            <div className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-accent uppercase">
                  {selectedUnsur ? `${selectedUnsur.kode_unsur}: ${selectedUnsur.nama_unsur}` : 'Belum ada Unsur'}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {selectedSubUnsur?.nama_sub_unsur || 'Pilih atau Tambah Sub Unsur di Kiri'}
                </h2>
              </div>

              {selectedSubUnsur && (
                <button
                  type="button"
                  onClick={() => setActivityModalOpen(true)}
                  className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors duration-150 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    add
                  </span>
                  <span>Tambah Kegiatan</span>
                </button>
              )}
            </div>

            {!selectedSubUnsur || selectedSubUnsur.kegiatan_list.length === 0 ? (
              <div className="bg-surface-card border border-outline rounded-xl p-gutter-xl text-center flex flex-col gap-gutter-md">
                <p className="font-body text-body-md text-text-muted">
                  Belum ada kegiatan pada Sub Unsur ini.
                </p>
              </div>
            ) : (
              selectedSubUnsur.kegiatan_list.map((act) => {
                const isExpanded = Boolean(expandedActivityIds[act.kegiatan_id]);
                if (!isExpanded) {
                  return (
                    <article
                      key={act.kegiatan_id}
                      className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-md"
                    >
                      <button
                        type="button"
                        onClick={() => toggleExpandActivity(act.kegiatan_id)}
                        className="flex items-center gap-gutter-sm text-left"
                      >
                        <span className="material-symbols-outlined text-title-md text-text-muted" aria-hidden="true">
                          expand_more
                        </span>
                        <h3 className="font-title text-title-md text-on-surface">
                          {act.nama_kegiatan}
                        </h3>
                        <span className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm tabular-nums">
                          {act.rubrik_list.length} Rubrik
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${act.nama_kegiatan}`}
                        onClick={() => handleDeleteActivity(act.kegiatan_id)}
                        className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-error-text hover:bg-error-container"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </article>
                  );
                }

                return (
                  <article
                    key={act.kegiatan_id}
                    className="bg-surface-card border border-outline rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="p-gutter-xl border-b border-outline flex flex-col gap-gutter-lg">
                      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                        <button
                          type="button"
                          onClick={() => toggleExpandActivity(act.kegiatan_id)}
                          className="flex items-center gap-gutter-sm text-left"
                        >
                          <span className="material-symbols-outlined text-title-md text-accent" aria-hidden="true">
                            expand_less
                          </span>
                          <h3 className="font-title text-title-md text-on-surface">
                            {act.nama_kegiatan}
                          </h3>
                        </button>

                        <button
                          type="button"
                          aria-label={`Hapus ${act.nama_kegiatan}`}
                          onClick={() => handleDeleteActivity(act.kegiatan_id)}
                          className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-error-text hover:bg-error-container transition-colors duration-150"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>

                      {/* Clickable Toggle Chips Semester 1-8 */}
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className="font-label text-label-md text-text-secondary mr-gutter-xs">
                          Pemetaan Semester (klik untuk aktif/nonaktif):
                        </span>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                          const enabled = act.semester_aktif.includes(sem);
                          return (
                            <button
                              key={sem}
                              type="button"
                              onClick={() => handleToggleSemester(act.kegiatan_id, sem)}
                              className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors cursor-pointer ${
                                enabled
                                  ? 'bg-accent text-on-accent hover:bg-primary'
                                  : 'bg-surface-muted text-text-muted hover:bg-outline'
                              }`}
                            >
                              Sem {sem}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="px-gutter-xl py-gutter-md bg-surface border-b border-outline">
                      <span className="font-label text-label-md text-on-surface">
                        Daftar Rubrik Poin &amp; Syarat Dokumen
                      </span>
                    </div>

                    <div className="w-full overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-surface border-b border-outline">
                          <tr>
                            <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                              Tingkat
                            </th>
                            <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                              Peran / Capaian
                            </th>
                            <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                              Bobot Poin
                            </th>
                            <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                              Syarat Dokumen Bukti
                            </th>
                            <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary text-right">
                              Aksi
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline">
                          {act.rubrik_list.map((row) => (
                            <tr key={row.rubrik_poin_id} className="hover:bg-surface">
                              <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface whitespace-nowrap">
                                {row.tingkat || 'Umum (Tunggal)'}
                              </td>
                              <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                                {row.peran_capaian || '-'}
                              </td>
                              <td className="px-gutter-lg py-gutter-md font-headline text-label-lg text-accent tabular-nums whitespace-nowrap">
                                {Number(row.bobot_poin).toFixed(2)}
                              </td>
                              <td className="px-gutter-lg py-gutter-md">
                                <div className="flex flex-wrap items-center gap-gutter-xs">
                                  {row.syarat_dokumen.length === 0 ? (
                                    <span className="font-body text-body-sm text-text-muted">Belum diatur</span>
                                  ) : (
                                    row.syarat_dokumen.map((d) => (
                                      <span
                                        key={d.rubrik_syarat_dokumen_id}
                                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                                          d.is_wajib
                                            ? 'bg-error-container text-on-error-container'
                                            : 'bg-surface-muted text-on-surface-muted'
                                        }`}
                                      >
                                        {d.nama_dokumen} ({d.is_wajib ? 'Wajib' : 'Opsional'})
                                      </span>
                                    ))
                                  )}
                                </div>
                              </td>
                              <td className="px-gutter-lg py-gutter-md text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  aria-label="Edit baris & syarat dokumen"
                                  onClick={() => openEditRubricModal(act.kegiatan_id, row)}
                                  className="text-text-muted hover:text-accent mr-gutter-sm"
                                >
                                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                    edit
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  aria-label="Hapus baris"
                                  onClick={() => handleDeleteRubricRow(row.rubrik_poin_id)}
                                  className="text-text-muted hover:text-error-text"
                                >
                                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                    delete
                                  </span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <footer className="p-gutter-lg bg-surface border-t border-outline flex items-center justify-start">
                      <button
                        type="button"
                        onClick={() => openAddRubricModal(act.kegiatan_id)}
                        className="inline-flex items-center justify-center gap-gutter-xs h-9 px-gutter-md rounded-DEFAULT bg-surface-card text-on-surface border border-outline font-label text-label-md hover:bg-surface-muted transition-colors duration-150 whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                          add
                        </span>
                        <span>Tambah Baris Rubrik Poin</span>
                      </button>
                    </footer>
                  </article>
                );
              })
            )}
          </section>
        </main>
      )}

      {activeTab === 'dokumen' && (
        <main className="p-page-margin flex flex-col gap-gutter-lg">
          <div className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Master Jenis Dokumen Bukti
              </h2>
              <p className="font-body text-body-sm text-text-muted">
                Daftar dokumen standar yang dapat dipilih sebagai syarat wajib/opsional pada setiap rubrik poin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDocModalOpen(true)}
              className="inline-flex items-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
              <span>Tambah Jenis Dokumen</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
            {documentTypes.map((dt) => (
              <article
                key={dt.jenis_dokumen_id}
                className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h3 className="font-title text-title-md text-on-surface">{dt.nama_dokumen}</h3>
                  <span className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-mono text-label-sm">
                    {dt.tipe_input}
                  </span>
                </div>
                <div className="pt-gutter-sm border-t border-outline flex items-center justify-between text-label-sm text-text-muted">
                  <span>Maks. 5 MB</span>
                  <span>Status: {dt.status}</span>
                </div>
              </article>
            ))}
          </div>
        </main>
      )}

      {activeTab === 'tahun' && (
        <main className="p-page-margin">
          <section className="bg-surface-card border border-outline rounded-xl overflow-hidden">
            <div className="px-gutter-xl py-gutter-lg border-b border-outline flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Pengaturan Tahun Akademik &amp; Ambang Batas KKN
                </h2>
                <p className="font-body text-body-sm text-text-muted">
                  Kelola daftar tahun akademik dan target minimal poin AKM sebagai syarat kelayakan KKN per angkatan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTaModalOpen(true)}
                className="inline-flex items-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  add
                </span>
                <span>Tambah Tahun Akademik</span>
              </button>
            </div>
            <div className="divide-y divide-outline">
              {academicYears.map((yr) => (
                <div
                  key={yr.tahun_akademik_id}
                  className="px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-lg"
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-title text-title-md text-on-surface">
                        Tahun Akademik {yr.kode_tahun_akademik}
                      </span>
                      <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                        {yr.status}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-text-muted">
                      Angkatan {yr.tahun_angkatan}
                      {yr.nomor_sk_pedoman ? ` • SK: ${yr.nomor_sk_pedoman}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-gutter-md">
                    <label className="font-label text-label-md text-text-secondary">
                      Minimal Poin KKN:
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      defaultValue={Number(yr.minimal_poin_kkn)}
                      onBlur={(e) =>
                        handleUpdateMinPoin(yr.tahun_akademik_id, Number(e.target.value) || 48)
                      }
                      className="w-24 rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-xs font-mono text-body-md text-on-surface tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* Modal: Tambah Tahun Akademik */}
      {taModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">Tambah Tahun Akademik Baru</h3>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Kode Tahun Akademik</label>
                <input
                  type="text"
                  value={newTaKode}
                  onChange={(e) => setNewTaKode(e.target.value)}
                  placeholder="cth. 2026/2027"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label className="font-label text-label-md text-on-surface">Tahun Angkatan</label>
                  <input
                    type="number"
                    value={newTaAngkatan}
                    onChange={(e) => setNewTaAngkatan(e.target.value)}
                    placeholder="2026"
                    className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label className="font-label text-label-md text-on-surface">Min. Poin KKN</label>
                  <input
                    type="number"
                    step="1"
                    value={newTaMinPoin}
                    onChange={(e) => setNewTaMinPoin(e.target.value)}
                    className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Nomor SK Pedoman (Opsional)</label>
                <input
                  type="text"
                  value={newTaSk}
                  onChange={(e) => setNewTaSk(e.target.value)}
                  placeholder="cth. SK Dekan FSH No. 01/2026"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
            </div>
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setTaModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateTahunAkademik}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Tahun Akademik
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah Unsur Baru */}
      {unsurModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">Tambah Unsur Baru</h3>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Kode Unsur</label>
                <input
                  type="text"
                  value={newUnsurKode}
                  onChange={(e) => setNewUnsurKode(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Nama Unsur</label>
                <input
                  type="text"
                  value={newUnsurNama}
                  onChange={(e) => setNewUnsurNama(e.target.value)}
                  placeholder="cth. Bidang Kewirausahaan dan Inovasi"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
            </div>
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setUnsurModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateUnsur}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Unsur
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Edit Nama Unsur */}
      {editUnsurTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">Edit Nama Unsur</h3>
            <input
              type="text"
              value={editUnsurTarget.nama}
              onChange={(e) => setEditUnsurTarget({ ...editUnsurTarget, nama: e.target.value })}
              className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
            />
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setEditUnsurTarget(null)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleUpdateUnsurName}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah Sub Unsur */}
      {subUnsurModalUnsur && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">
              Tambah Sub Unsur ke {subUnsurModalUnsur.nama}
            </h3>
            <input
              type="text"
              value={newSubUnsurNama}
              onChange={(e) => setNewSubUnsurNama(e.target.value)}
              placeholder="cth. Penulisan Karya Ilmiah dan Inovasi"
              className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
            />
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setSubUnsurModalUnsur(null)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateSubUnsur}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Sub Unsur
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah Kegiatan */}
      {activityModalOpen && selectedSubUnsur && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">
              Tambah Kegiatan ke {selectedSubUnsur.nama_sub_unsur}
            </h3>
            <input
              type="text"
              value={newActivityName}
              onChange={(e) => setNewActivityName(e.target.value)}
              placeholder="cth. Menulis buku ajar atau monograf"
              className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
            />
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setActivityModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateActivity}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Kegiatan
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah / Edit Baris Rubrik & Syarat Dokumen */}
      {rubricModalContext && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-lg rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto">
            <div>
              <h3 className="font-headline text-headline-md text-on-surface">
                {rubricModalContext.row ? 'Edit Baris Rubrik & Syarat Dokumen' : 'Tambah Baris Rubrik Poin'}
              </h3>
              <p className="font-body text-body-sm text-text-muted mt-1">
                Kosongkan Tingkat &amp; Peran jika kegiatan memiliki bobot poin tunggal.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Tingkat (Opsional)</label>
                <input
                  type="text"
                  value={rubTingkat}
                  onChange={(e) => setRubTingkat(e.target.value)}
                  placeholder="cth. Nasional"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Peran / Capaian (Opsional)</label>
                <input
                  type="text"
                  value={rubPeran}
                  onChange={(e) => setRubPeran(e.target.value)}
                  placeholder="cth. Ketua / >36 Jam"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Bobot Poin</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={rubPoin}
                  onChange={(e) => setRubPoin(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface">
                Syarat Dokumen Bukti
              </span>
              <div className="flex flex-col gap-gutter-xs">
                {documentTypes.map((dt) => {
                  const cfg = rubSelectedDocs[dt.jenis_dokumen_id] ?? {
                    selected: false,
                    wajib: true,
                  };
                  return (
                    <div
                      key={dt.jenis_dokumen_id}
                      className="rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md"
                    >
                      <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.selected}
                          onChange={(e) =>
                            setRubSelectedDocs((prev) => ({
                              ...prev,
                              [dt.jenis_dokumen_id]: {
                                selected: e.target.checked,
                                wajib: cfg.wajib,
                              },
                            }))
                          }
                          className="rounded text-accent"
                        />
                        <span className="font-label text-label-md text-on-surface">
                          {dt.nama_dokumen}
                        </span>
                      </label>

                      {cfg.selected && (
                        <select
                          value={cfg.wajib ? 'wajib' : 'opsional'}
                          onChange={(e) =>
                            setRubSelectedDocs((prev) => ({
                              ...prev,
                              [dt.jenis_dokumen_id]: {
                                selected: true,
                                wajib: e.target.value === 'wajib',
                              },
                            }))
                          }
                          className="rounded-sm border border-outline bg-surface-card px-gutter-sm py-gutter-xs font-label text-label-sm"
                        >
                          <option value="wajib">Wajib</option>
                          <option value="opsional">Opsional</option>
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <footer className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-outline">
              <button
                type="button"
                onClick={() => setRubricModalContext(null)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveRubricModal}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Rubrik
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah Jenis Dokumen */}
      {docModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">
              Tambah Jenis Dokumen Bukti
            </h3>
            <div className="flex flex-col gap-gutter-md">
              <input
                type="text"
                value={newDocName}
                onChange={(e) => setNewDocName(e.target.value)}
                placeholder="Nama dokumen (cth. Surat Keterangan Usaha)"
                className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
              />
              <select
                value={newDocTipe}
                onChange={(e) =>
                  setNewDocTipe(e.target.value as 'file' | 'link' | 'file_atau_link')
                }
                className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
              >
                <option value="file">Unggah File (PDF/JPG/PNG)</option>
                <option value="link">Input URL Link</option>
                <option value="file_atau_link">File atau URL Link</option>
              </select>
            </div>
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateDocType}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Dokumen
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};