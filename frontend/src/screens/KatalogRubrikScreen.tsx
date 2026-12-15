import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

interface TahunAkademikApi {
  tahun_akademik_id: number;
  kode_tahun_akademik: string;
  tahun_angkatan: number;
  minimal_poin_kkn: string;
  nomor_sk_pedoman: string | null;
  status: string;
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

const TIPE_INPUT_LABEL: Record<string, string> = {
  file: 'File',
  link: 'URL',
  file_atau_link: 'File/URL',
};

export const KatalogRubrikScreen: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { setActiveScreen, pushToast } = useSimAkm();

  const [academicYears, setAcademicYears] = useState<TahunAkademikApi[]>([]);
  const [selectedTaId, setSelectedTaId] = useState<number | null>(null);
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [unsurFilter, setUnsurFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [rubricTree, setRubricTree] = useState<UnsurTreeApi[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const isMahasiswa = Boolean(user?.mahasiswa_info);

  // 1. Muat daftar Tahun Akademik dari MySQL
  const fetchTahunAkademik = useCallback(async () => {
    try {
      const res = await api.get<TahunAkademikApi[]>('/tahun-akademik/');
      setAcademicYears(res.data);

      if (user?.mahasiswa_info?.tahun_akademik_id) {
        setSelectedTaId(user.mahasiswa_info.tahun_akademik_id);
      } else if (res.data.length > 0) {
        setSelectedTaId((prev) => prev ?? res.data[0].tahun_akademik_id);
      }
    } catch {
      pushToast('Gagal memuat daftar Tahun Akademik.', 'error');
    }
  }, [user?.mahasiswa_info?.tahun_akademik_id]);

  // 2. Muat pohon rubrik real-time sesuai Tahun Akademik & Semester
  const fetchKatalog = useCallback(async (taId: number, sem: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('tahun_akademik_id', String(taId));
      if (sem !== 'all') {
        params.set('semester', sem);
      }
      const res = await api.get<{ tree: UnsurTreeApi[] }>(
        `/rubrik/options/?${params.toString()}`
      );
      setRubricTree(res.data.tree || []);
    } catch {
      pushToast('Gagal memuat Katalog Rubrik Poin dari server.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTahunAkademik();
  }, [fetchTahunAkademik]);

  useEffect(() => {
    if (selectedTaId !== null) {
      fetchKatalog(selectedTaId, semesterFilter);
    }
  }, [selectedTaId, semesterFilter, fetchKatalog]);

  const currentTa = useMemo(
    () => academicYears.find((y) => y.tahun_akademik_id === selectedTaId) ?? null,
    [academicYears, selectedTaId]
  );

  // Saring pohon berdasarkan Unsur & kata kunci pencarian
  const filteredTree = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return rubricTree
      .filter((u) => unsurFilter === 'all' || String(u.unsur_id) === unsurFilter)
      .map((unsur) => {
        const filteredSubs = unsur.sub_unsur_list
          .map((sub) => {
            const filteredKegiatan = sub.kegiatan_list.filter((keg) => {
              if (!q) return true;
              const matchKegiatan =
                unsur.nama_unsur.toLowerCase().includes(q) ||
                unsur.kode_unsur.toLowerCase().includes(q) ||
                sub.nama_sub_unsur.toLowerCase().includes(q) ||
                keg.nama_kegiatan.toLowerCase().includes(q);
              if (matchKegiatan) return true;

              return keg.rubrik_list.some(
                (r) =>
                  (r.tingkat || '').toLowerCase().includes(q) ||
                  (r.peran_capaian || '').toLowerCase().includes(q) ||
                  r.syarat_dokumen.some((d) => d.nama_dokumen.toLowerCase().includes(q))
              );
            });
            return { ...sub, kegiatan_list: filteredKegiatan };
          })
          .filter((sub) => sub.kegiatan_list.length > 0);

        return { ...unsur, sub_unsur_list: filteredSubs };
      })
      .filter((unsur) => unsur.sub_unsur_list.length > 0);
  }, [rubricTree, unsurFilter, searchQuery]);

  // Statistik ringkas katalog yang sedang tampil
  const summaryStats = useMemo(() => {
    let totalKegiatan = 0;
    let totalRubrik = 0;
    filteredTree.forEach((u) =>
      u.sub_unsur_list.forEach((su) => {
        totalKegiatan += su.kegiatan_list.length;
        su.kegiatan_list.forEach((k) => {
          totalRubrik += k.rubrik_list.length;
        });
      })
    );
    return {
      totalUnsur: filteredTree.length,
      totalKegiatan,
      totalRubrik,
    };
  }, [filteredTree]);

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Header & Filter Bar */}
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg text-on-surface">
                Katalog Rubrik Poin
              </h1>
              {currentTa && (
                <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    menu_book
                  </span>
                  <span>
                    TA {currentTa.kode_tahun_akademik} • Target KKN{' '}
                    {Number(currentTa.minimal_poin_kkn).toFixed(2)} Poin
                  </span>
                </span>
              )}
            </div>
            <p className="font-body text-body-sm text-text-muted">
              Referensi resmi unsur kegiatan, pemetaan Semester 1–8, bobot poin, dan syarat dokumen bukti (tersinkronisasi langsung dengan Master Rubrik).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {selectedTaId !== null && (
              <button
                type="button"
                onClick={() => fetchKatalog(selectedTaId, semesterFilter)}
                className="inline-flex items-center justify-center gap-gutter-xs h-10 px-gutter-md rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  refresh
                </span>
                <span>Segarkan</span>
              </button>
            )}

            {hasPermission('rubrik.manage') && (
              <button
                type="button"
                onClick={() => setActiveScreen('rubrik')}
                className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  edit_note
                </span>
                <span>Kelola di Master Rubrik</span>
              </button>
            )}

            {hasPermission('pengajuan.create') && (
              <button
                type="button"
                onClick={() => setActiveScreen('pengajuan')}
                className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  add_circle
                </span>
                <span>Ajukan Kegiatan</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls */}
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
                placeholder="Cari kegiatan, tingkat, peran, atau dokumen..."
                aria-label="Cari di katalog rubrik"
                className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            {!isMahasiswa && (
              <select
                aria-label="Pilih Tahun Akademik"
                value={selectedTaId ?? ''}
                onChange={(e) => {
                  setSelectedTaId(Number(e.target.value));
                  setUnsurFilter('all');
                }}
                className="rounded-DEFAULT border border-accent bg-primary-container text-on-primary-container font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none"
              >
                {academicYears.map((y) => (
                  <option key={y.tahun_akademik_id} value={y.tahun_akademik_id}>
                    TA {y.kode_tahun_akademik} (Angkatan {y.tahun_angkatan})
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter Semester"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none"
            >
              <option value="all">Semua Semester (1–8)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={String(s)}>
                  Semester {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Unsur"
              value={unsurFilter}
              onChange={(e) => setUnsurFilter(e.target.value)}
              className="rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none"
            >
              <option value="all">Semua Unsur</option>
              {rubricTree.map((u) => (
                <option key={u.unsur_id} value={String(u.unsur_id)}>
                  {u.kode_unsur}: {u.nama_unsur}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-gutter-sm font-label text-label-sm text-text-muted tabular-nums">
            <span>{summaryStats.totalUnsur} Unsur</span>
            <span>•</span>
            <span>{summaryStats.totalKegiatan} Kegiatan</span>
            <span>•</span>
            <span className="text-accent">{summaryStats.totalRubrik} Baris Rubrik</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-page-margin flex flex-col gap-gutter-xl">
        {loading ? (
          <div className="rounded-xl bg-surface-card border border-outline p-gutter-xl text-center">
            <p className="font-label text-label-lg text-text-muted">
              Memuat katalog rubrik poin...
            </p>
          </div>
        ) : filteredTree.length === 0 ? (
          <div className="rounded-xl bg-surface-card border border-outline p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-display-lg text-text-muted" aria-hidden="true">
              search_off
            </span>
            <p className="font-title text-title-md text-on-surface">
              Tidak ada rubrik yang cocok
            </p>
            <p className="font-body text-body-sm text-text-muted">
              Coba ubah filter Tahun Akademik, Semester, atau kata kunci pencarian Anda.
            </p>
          </div>
        ) : (
          filteredTree.map((unsur) => (
            <section
              key={unsur.unsur_id}
              className="bg-surface-card border border-outline rounded-xl overflow-hidden flex flex-col"
            >
              {/* Unsur Banner */}
              <div className="bg-primary text-on-primary px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md">
                  <span className="px-gutter-md py-gutter-xs rounded-lg bg-accent text-on-accent font-mono text-label-lg">
                    {unsur.kode_unsur}
                  </span>
                  <h2 className="font-headline text-title-lg">{unsur.nama_unsur}</h2>
                </div>
                <span className="font-label text-label-sm text-primary-container tabular-nums">
                  {unsur.sub_unsur_list.length} Sub Unsur
                </span>
              </div>

              {/* Sub Unsur & Kegiatan */}
              <div className="divide-y divide-outline">
                {unsur.sub_unsur_list.map((sub) => (
                  <div key={sub.sub_unsur_id} className="p-gutter-xl flex flex-col gap-gutter-lg">
                    <h3 className="font-title text-title-md text-accent flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        subdirectory_arrow_right
                      </span>
                      <span>{sub.nama_sub_unsur}</span>
                    </h3>

                    <div className="flex flex-col gap-gutter-lg">
                      {sub.kegiatan_list.map((keg) => (
                        <article
                          key={keg.kegiatan_id}
                          className="rounded-xl border border-outline bg-surface overflow-hidden"
                        >
                          <div className="px-gutter-lg py-gutter-md border-b border-outline flex flex-wrap items-center justify-between gap-gutter-md bg-surface-card">
                            <h4 className="font-label text-label-lg text-on-surface">
                              {keg.nama_kegiatan}
                            </h4>
                            <div className="flex flex-wrap items-center gap-gutter-xs">
                              <span className="font-label text-label-sm text-text-muted mr-1">
                                Semester Aktif:
                              </span>
                              {keg.semester_aktif.length === 0 ? (
                                <span className="px-gutter-sm py-gutter-xs rounded-full bg-surface-muted text-text-muted font-label text-label-sm">
                                  Belum dipetakan
                                </span>
                              ) : (
                                keg.semester_aktif.map((sem) => (
                                  <span
                                    key={sem}
                                    className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm tabular-nums"
                                  >
                                    Sem {sem}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="w-full overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead className="bg-surface border-b border-outline">
                                <tr>
                                  <th scope="col" className="px-gutter-lg py-gutter-sm font-label text-label-sm text-text-secondary">
                                    Tingkat
                                  </th>
                                  <th scope="col" className="px-gutter-lg py-gutter-sm font-label text-label-sm text-text-secondary">
                                    Peran / Capaian
                                  </th>
                                  <th scope="col" className="px-gutter-lg py-gutter-sm font-label text-label-sm text-text-secondary">
                                    Bobot Poin
                                  </th>
                                  <th scope="col" className="px-gutter-lg py-gutter-sm font-label text-label-sm text-text-secondary">
                                    Syarat Dokumen Bukti
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-outline bg-surface-card">
                                {keg.rubrik_list.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={4}
                                      className="px-gutter-lg py-gutter-md font-body text-body-sm text-text-muted"
                                    >
                                      Belum ada baris rubrik poin pada kegiatan ini.
                                    </td>
                                  </tr>
                                ) : (
                                  keg.rubrik_list.map((row) => (
                                    <tr key={row.rubrik_poin_id} className="hover:bg-surface">
                                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface whitespace-nowrap">
                                        {row.tingkat || 'Umum (Tunggal)'}
                                      </td>
                                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                                        {row.peran_capaian || '-'}
                                      </td>
                                      <td className="px-gutter-lg py-gutter-md font-headline text-label-lg text-accent tabular-nums whitespace-nowrap">
                                        +{Number(row.bobot_poin).toFixed(2)} Poin
                                      </td>
                                      <td className="px-gutter-lg py-gutter-md">
                                        <div className="flex flex-wrap items-center gap-gutter-xs">
                                          {row.syarat_dokumen.length === 0 ? (
                                            <span className="font-body text-body-sm text-text-muted">
                                              Belum diatur
                                            </span>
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
                                                {d.nama_dokumen} (
                                                {d.is_wajib ? 'Wajib' : 'Opsional'} •{' '}
                                                {TIPE_INPUT_LABEL[d.tipe_input] || d.tipe_input})
                                              </span>
                                            ))
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </main>
    </div>
  );
};