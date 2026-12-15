import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

interface BuktiItem {
  bukti_pengajuan_id: number;
  rubrik_syarat_dokumen: number;
  nama_dokumen: string;
  tipe_input: 'file' | 'link' | 'file_atau_link';
  is_wajib: boolean;
  file_url: string | null;
  url_link: string | null;
}

interface ValidasiLogItem {
  validasi_log_id: number;
  validator_nama: string;
  tahap_validasi: string;
  hasil_validasi: 'disetujui' | 'ditolak';
  alasan_penolakan: string | null;
  validated_at: string;
}

interface PengajuanApiItem {
  pengajuan_poin_id: number;
  nim: string;
  nama_mahasiswa: string;
  nama_prodi: string;
  rubrik_poin: number | null;
  kegiatan_nama: string;
  tingkat: string | null;
  peran_capaian: string | null;
  bobot_poin: string;
  semester: number | null;
  nomor_semester: number;
  nama_acara: string;
  tanggal_kegiatan: string;
  status_validasi:
    | 'menunggu_dpa'
    | 'menunggu_admin'
    | 'menunggu_kaprodi'
    | 'disetujui'
    | 'ditolak';
  create_at: string;
  bukti_list: BuktiItem[];
  logs: ValidasiLogItem[];
}

interface SyaratDokumenOption {
  rubrik_syarat_dokumen_id: number;
  nama_dokumen: string;
  tipe_input: 'file' | 'link' | 'file_atau_link';
  is_wajib: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  menunggu_dpa: 'Menunggu DPA',
  menunggu_admin: 'Menunggu Admin',
  menunggu_kaprodi: 'Menunggu Kaprodi',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

const TAHAP_LABELS: Record<string, string> = {
  dpa: 'DPA',
  admin_kemahasiswaan: 'Admin Kemahasiswaan',
  kaprodi: 'Kaprodi',
};

function normalizePengajuanItem(raw: any, index: number): PengajuanApiItem {
  const id = Number(raw?.pengajuan_poin_id ?? raw?.id ?? index + 1);
  const rubrikId =
    typeof raw?.rubrik_poin === 'object' && raw?.rubrik_poin !== null
      ? Number(raw.rubrik_poin.rubrik_poin_id ?? raw.rubrik_poin.id) || null
      : Number(raw?.rubrik_poin ?? raw?.rubrik_poin_id ?? raw?.rubrik_detail?.rubrik_poin_id) || null;

  const semId =
    typeof raw?.semester === 'object' && raw?.semester !== null
      ? Number(raw.semester.semester_id ?? raw.semester.id) || null
      : Number(raw?.semester ?? raw?.semester_id) || null;

  const rawLogs = Array.isArray(raw?.logs)
    ? raw.logs
    : Array.isArray(raw?.validasi_logs)
    ? raw.validasi_logs
    : Array.isArray(raw?.log_validasi)
    ? raw.log_validasi
    : [];

  const logs: ValidasiLogItem[] = rawLogs.map((l: any, idx: number) => ({
    validasi_log_id: Number(l?.validasi_log_id ?? l?.id ?? idx + 1),
    validator_nama: l?.validator_nama ?? l?.validator?.nama_lengkap ?? 'Verifikator',
    tahap_validasi: l?.tahap_validasi ?? '',
    hasil_validasi: l?.hasil_validasi ?? 'disetujui',
    alasan_penolakan: l?.alasan_penolakan ?? null,
    validated_at: l?.validated_at ?? l?.create_at ?? new Date().toISOString(),
  }));

  const rawBukti = Array.isArray(raw?.bukti_list)
    ? raw.bukti_list
    : Array.isArray(raw?.bukti)
    ? raw.bukti
    : Array.isArray(raw?.dokumen_bukti)
    ? raw.dokumen_bukti
    : [];

  const bukti_list: BuktiItem[] = rawBukti.map((b: any, idx: number) => ({
    bukti_pengajuan_id: Number(b?.bukti_pengajuan_id ?? b?.id ?? idx + 1),
    rubrik_syarat_dokumen: Number(
      b?.rubrik_syarat_dokumen ?? b?.rubrik_syarat_dokumen_id ?? idx + 1
    ),
    nama_dokumen: b?.nama_dokumen ?? b?.jenis_dokumen_nama ?? `Dokumen Bukti ${idx + 1}`,
    tipe_input: b?.tipe_input ?? 'file_atau_link',
    is_wajib: Boolean(b?.is_wajib ?? true),
    file_url: b?.file_url ?? b?.file_path ?? null,
    url_link: b?.url_link ?? null,
  }));

  return {
    pengajuan_poin_id: id,
    nim: raw?.nim ?? raw?.mahasiswa_nim ?? '',
    nama_mahasiswa: raw?.nama_mahasiswa ?? raw?.mahasiswa_nama ?? '-',
    nama_prodi: raw?.nama_prodi ?? raw?.prodi_nama ?? '-',
    rubrik_poin: rubrikId,
    kegiatan_nama: raw?.kegiatan_nama ?? raw?.rubrik_detail?.nama_kegiatan ?? 'Kegiatan AKM',
    tingkat: raw?.tingkat ?? raw?.rubrik_detail?.tingkat ?? null,
    peran_capaian: raw?.peran_capaian ?? raw?.rubrik_detail?.peran_capaian ?? null,
    bobot_poin: String(raw?.bobot_poin ?? raw?.rubrik_detail?.bobot_poin ?? '0'),
    semester: semId,
    nomor_semester: Number(raw?.nomor_semester ?? raw?.semester?.nomor_semester ?? 1),
    nama_acara: raw?.nama_acara ?? '-',
    tanggal_kegiatan: raw?.tanggal_kegiatan ?? '',
    status_validasi: raw?.status_validasi ?? 'menunggu_dpa',
    create_at: raw?.create_at ?? '',
    bukti_list,
    logs,
  };
}

export const RiwayatPengajuanScreen: React.FC = () => {
  const { setActiveScreen, pushToast } = useSimAkm();

  const [submissions, setSubmissions] = useState<PengajuanApiItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Modal Detail & Jejak Validasi
  const [detailTarget, setDetailTarget] = useState<PengajuanApiItem | null>(null);

  // Modal Ajukan Ulang (Resubmit)
  const [resubmitTarget, setResubmitTarget] = useState<PengajuanApiItem | null>(null);
  const [resubmitNamaAcara, setResubmitNamaAcara] = useState('');
  const [resubmitTanggal, setResubmitTanggal] = useState('');
  const [resubmitSyaratList, setResubmitSyaratList] = useState<SyaratDokumenOption[]>([]);
  const [resubmitFiles, setResubmitFiles] = useState<Record<number, File | null>>({});
  const [resubmitLinks, setResubmitLinks] = useState<Record<number, string>>({});
  const [submittingResubmit, setSubmittingResubmit] = useState(false);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<any[]>('/pengajuan/');
      const normalized = Array.isArray(res.data)
        ? res.data.map((row, idx) => normalizePengajuanItem(row, idx))
        : [];
      setSubmissions(normalized);
    } catch {
      pushToast('Gagal memuat riwayat pengajuan dari server.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  const items = useMemo(() => {
    return submissions.filter((s) => {
      if (statusFilter !== 'all' && s.status_validasi !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          s.nama_acara.toLowerCase().includes(q) ||
          s.kegiatan_nama.toLowerCase().includes(q) ||
          (s.tingkat || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [submissions, statusFilter, search]);

  const openResubmitModal = async (item: PengajuanApiItem) => {
    setResubmitTarget(item);
    setResubmitNamaAcara(item.nama_acara);
    setResubmitTanggal(item.tanggal_kegiatan);
    setResubmitFiles({});

    const initialLinks: Record<number, string> = {};
    (item.bukti_list || []).forEach((b) => {
      if (b.url_link) {
        initialLinks[b.rubrik_syarat_dokumen] = b.url_link;
      }
    });
    setResubmitLinks(initialLinks);

    // Panggil endpoint syarat dokumen hanya jika rubrik_poin ID valid
    if (item.rubrik_poin) {
      try {
        const res = await api.get<SyaratDokumenOption[]>(
          `/rubrik/${item.rubrik_poin}/syarat-dokumen/`
        );
        if (Array.isArray(res.data) && res.data.length > 0) {
          setResubmitSyaratList(res.data);
          return;
        }
      } catch {
        // Lanjut ke fallback bukti_list di bawah
      }
    }

    setResubmitSyaratList(
      (item.bukti_list || []).map((b) => ({
        rubrik_syarat_dokumen_id: b.rubrik_syarat_dokumen,
        nama_dokumen: b.nama_dokumen,
        tipe_input: b.tipe_input,
        is_wajib: b.is_wajib,
      }))
    );
  };

  const handleConfirmResubmit = async () => {
    if (!resubmitTarget) return;
    if (!resubmitNamaAcara.trim() || !resubmitTanggal) {
      pushToast('Nama acara dan tanggal kegiatan wajib diisi.', 'error');
      return;
    }

    setSubmittingResubmit(true);
    try {
      const formData = new FormData();
      formData.append('nama_acara', resubmitNamaAcara.trim());
      formData.append('tanggal_kegiatan', resubmitTanggal);
      if (resubmitTarget.rubrik_poin) {
        formData.append('rubrik_poin_id', String(resubmitTarget.rubrik_poin));
      }
      if (resubmitTarget.semester) {
        formData.append('semester_id', String(resubmitTarget.semester));
      }

      resubmitSyaratList.forEach((syarat) => {
        const sid = syarat.rubrik_syarat_dokumen_id;
        const fileObj = resubmitFiles[sid];
        const linkVal = (resubmitLinks[sid] || '').trim();
        if (fileObj) {
          formData.append(`bukti_file_${sid}`, fileObj);
        } else if (linkVal) {
          formData.append(`bukti_link_${sid}`, linkVal);
        }
      });

      await api.post(`/pengajuan/${resubmitTarget.pengajuan_poin_id}/resubmit/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      pushToast('Pengajuan perbaikan berhasil dikirim kembali ke antrean DPA.', 'success');
      setResubmitTarget(null);
      fetchSubmissions();
    } catch (err: any) {
      pushToast(
        err?.response?.data?.detail || 'Gagal mengirim pengajuan ulang. Periksa kelengkapan berkas.',
        'error'
      );
    } finally {
      setSubmittingResubmit(false);
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Riwayat Pengajuan Kegiatan
          </h1>
        </div>
        <div className="flex items-center gap-gutter-md">
          <NotificationBell />
          <button
            type="button"
            onClick={() => setActiveScreen('pengajuan')}
            className="inline-flex items-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Ajukan Kegiatan</span>
          </button>
        </div>
      </header>

      <main className="p-page-margin flex flex-col gap-gutter-lg">
        <div className="bg-surface-card border border-outline rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama acara, kegiatan, atau tingkat..."
            className="w-full sm:w-80 rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm font-body text-body-md"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm font-label text-label-md"
          >
            <option value="all">Semua Status</option>
            <option value="menunggu_dpa">Menunggu DPA</option>
            <option value="menunggu_admin">Menunggu Admin</option>
            <option value="menunggu_kaprodi">Menunggu Kaprodi</option>
            <option value="disetujui">Disetujui</option>
            <option value="ditolak">Ditolak</option>
          </select>
        </div>

        <section className="bg-surface-card border border-outline rounded-xl overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface border-b border-outline">
                <tr>
                  <th className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary">
                    Acara &amp; Klasifikasi
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Semester
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Tanggal
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Poin
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Status
                  </th>
                  <th className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-xl py-gutter-xl text-center text-text-muted">
                      Memuat riwayat pengajuan...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-xl py-gutter-xl text-center text-text-muted">
                      Belum ada data pengajuan kegiatan sesuai filter saat ini.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => {
                    const rejectLog = [...(item.logs || [])]
                      .reverse()
                      .find((l) => l.hasil_validasi === 'ditolak');
                    return (
                      <tr
                        key={`pengajuan-${item.pengajuan_poin_id}-${idx}`}
                        className={
                          item.status_validasi === 'ditolak'
                            ? 'bg-error-container/40'
                            : 'hover:bg-surface'
                        }
                      >
                        <td className="px-gutter-xl py-gutter-lg">
                          <div className="flex flex-col gap-gutter-xs">
                            <span className="font-label text-label-lg text-on-surface">
                              {item.nama_acara}
                            </span>
                            <span className="font-body text-body-sm text-text-muted">
                              {item.kegiatan_nama} • {item.tingkat || 'Umum'}
                              {item.peran_capaian ? ` (${item.peran_capaian})` : ''}
                            </span>
                            {item.status_validasi === 'ditolak' && rejectLog?.alasan_penolakan && (
                              <span className="font-body text-body-sm text-error-text">
                                Catatan Penolakan ({TAHAP_LABELS[rejectLog.tahap_validasi] || rejectLog.tahap_validasi}):{' '}
                                {rejectLog.alasan_penolakan}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-lg">
                          <span className="px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                            Sem {item.nomor_semester}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-lg font-body text-body-md text-text-secondary tabular-nums whitespace-nowrap">
                          {item.tanggal_kegiatan}
                        </td>
                        <td className="px-gutter-lg py-gutter-lg font-label text-label-lg text-on-surface tabular-nums">
                          {Number(item.bobot_poin).toFixed(2)}
                        </td>
                        <td className="px-gutter-lg py-gutter-lg">
                          <span
                            className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                              item.status_validasi === 'disetujui'
                                ? 'bg-success-container text-on-success-container'
                                : item.status_validasi === 'ditolak'
                                ? 'bg-surface-card text-error-text border border-error'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {STATUS_LABELS[item.status_validasi] || item.status_validasi}
                          </span>
                        </td>
                        <td className="px-gutter-xl py-gutter-lg text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => setDetailTarget(item)}
                              className="px-gutter-md py-gutter-xs rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-label text-label-sm hover:bg-surface-muted"
                            >
                              Detail &amp; Catatan
                            </button>
                            {item.status_validasi === 'ditolak' && (
                              <button
                                type="button"
                                onClick={() => openResubmitModal(item)}
                                className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-accent text-on-accent font-label text-label-sm hover:bg-primary"
                              >
                                Ajukan Ulang
                              </button>
                            )}
                          </div>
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

      {/* Modal: Detail Pengajuan & Jejak Catatan Validasi */}
      {detailTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="w-full max-w-xl rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h3 className="font-headline text-headline-md text-on-surface">
                  {detailTarget.nama_acara}
                </h3>
                <p className="font-body text-body-sm text-text-muted mt-1">
                  {detailTarget.kegiatan_nama} • Semester {detailTarget.nomor_semester} •{' '}
                  {Number(detailTarget.bobot_poin).toFixed(2)} Poin
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail"
                onClick={() => setDetailTarget(null)}
                className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-text-muted hover:bg-surface-muted"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {/* Jejak Validasi */}
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface uppercase">
                Jejak Keputusan &amp; Catatan Verifikator
              </span>
              {(detailTarget.logs || []).length === 0 ? (
                <p className="rounded-lg border border-outline bg-surface p-gutter-md font-body text-body-sm text-text-muted">
                  Belum ada catatan pemeriksaan. Pengajuan masih menunggu verifikasi tahap awal oleh DPA.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {(detailTarget.logs || []).map((log, lIdx) => (
                    <div
                      key={`log-${log.validasi_log_id}-${lIdx}`}
                      className={`rounded-lg border p-gutter-md flex flex-col gap-gutter-xs ${
                        log.hasil_validasi === 'ditolak'
                          ? 'border-error bg-error-container/50'
                          : 'border-outline bg-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-on-surface">
                          Tahap {TAHAP_LABELS[log.tahap_validasi] || log.tahap_validasi} —{' '}
                          {log.validator_nama}
                        </span>
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                            log.hasil_validasi === 'disetujui'
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-error text-on-primary'
                          }`}
                        >
                          {log.hasil_validasi === 'disetujui' ? 'Disetujui' : 'Ditolak'}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-text-muted">
                        {new Date(log.validated_at).toLocaleString('id-ID')}
                      </span>
                      {log.alasan_penolakan && (
                        <p className="font-body text-body-sm text-error-text mt-1">
                          Alasan Penolakan: {log.alasan_penolakan}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Lampiran Bukti */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface uppercase">
                Dokumen Bukti Terlampir
              </span>
              {(detailTarget.bukti_list || []).length === 0 ? (
                <p className="font-body text-body-sm text-text-muted">Tidak ada rincian berkas.</p>
              ) : (
                (detailTarget.bukti_list || []).map((b, bIdx) => (
                  <div
                    key={`bukti-${b.bukti_pengajuan_id}-${bIdx}`}
                    className="flex items-center justify-between gap-gutter-sm rounded-lg border border-outline bg-surface px-gutter-md py-gutter-sm"
                  >
                    <span className="font-body text-body-sm text-on-surface">{b.nama_dokumen}</span>
                    {b.file_url || b.url_link ? (
                      <a
                        href={b.file_url || b.url_link || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="font-label text-label-sm text-accent hover:underline"
                      >
                        Buka Berkas
                      </a>
                    ) : (
                      <span className="font-body text-body-sm text-text-muted">-</span>
                    )}
                  </div>
                ))
              )}
            </div>

            <footer className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-outline">
              {detailTarget.status_validasi === 'ditolak' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    openResubmitModal(target);
                  }}
                  className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
                >
                  Perbaiki &amp; Ajukan Ulang
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Tutup
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Perbaikan & Ajukan Ulang */}
      {resubmitTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="w-full max-w-xl rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto">
            <div>
              <h3 className="font-headline text-headline-md text-on-surface">
                Perbaiki &amp; Ajukan Ulang Kegiatan
              </h3>
              <p className="font-body text-body-sm text-text-muted mt-1">
                Perbarui nama acara, tanggal, atau unggah dokumen pengganti sesuai catatan verifikator.
              </p>
            </div>

            {(() => {
              const lastReject = [...(resubmitTarget.logs || [])]
                .reverse()
                .find((l) => l.hasil_validasi === 'ditolak');
              if (!lastReject?.alasan_penolakan) return null;
              return (
                <div className="rounded-lg border border-error bg-error-container p-gutter-md">
                  <span className="font-label text-label-sm text-on-error-container block">
                    Alasan Penolakan Sebelumnya ({TAHAP_LABELS[lastReject.tahap_validasi] || lastReject.tahap_validasi}):
                  </span>
                  <p className="font-body text-body-sm text-on-error-container mt-1">
                    {lastReject.alasan_penolakan}
                  </p>
                </div>
              );
            })()}

            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">
                  Nama Acara / Kegiatan Spesifik
                </label>
                <input
                  type="text"
                  value={resubmitNamaAcara}
                  onChange={(e) => setResubmitNamaAcara(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">
                  Tanggal Pelaksanaan
                </label>
                <input
                  type="date"
                  value={resubmitTanggal}
                  onChange={(e) => setResubmitTanggal(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                />
              </div>

              <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline">
                <span className="font-label text-label-md text-on-surface">
                  Dokumen Bukti (Unggah baru untuk mengganti berkas lama)
                </span>
                {resubmitSyaratList.map((syarat, sIdx) => {
                  const sid = syarat.rubrik_syarat_dokumen_id;
                  const oldBukti = (resubmitTarget.bukti_list || []).find(
                    (b) => b.rubrik_syarat_dokumen === sid
                  );
                  return (
                    <div
                      key={`syarat-${sid}-${sIdx}`}
                      className="rounded-lg border border-outline bg-surface p-gutter-md flex flex-col gap-gutter-xs"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-on-surface">
                          {syarat.nama_dokumen}
                        </span>
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                            syarat.is_wajib
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-surface-muted text-text-muted'
                          }`}
                        >
                          {syarat.is_wajib ? 'Wajib' : 'Opsional'}
                        </span>
                      </div>

                      {oldBukti && (oldBukti.file_url || oldBukti.url_link) && (
                        <span className="font-body text-body-sm text-success">
                          Berkas sebelumnya tersimpan ({oldBukti.file_url ? 'File terunggah' : 'Link tersimpan'})
                        </span>
                      )}

                      {syarat.tipe_input !== 'link' && (
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) =>
                            setResubmitFiles((prev) => ({
                              ...prev,
                              [sid]: e.target.files?.[0] || null,
                            }))
                          }
                          className="font-body text-body-sm text-on-surface mt-1"
                        />
                      )}

                      {(syarat.tipe_input === 'link' || syarat.tipe_input === 'file_atau_link') && (
                        <input
                          type="url"
                          value={resubmitLinks[sid] || ''}
                          onChange={(e) =>
                            setResubmitLinks((prev) => ({ ...prev, [sid]: e.target.value }))
                          }
                          placeholder="https://..."
                          className="rounded-DEFAULT border border-outline bg-surface-card px-gutter-md py-gutter-xs font-body text-body-sm mt-1"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <footer className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-outline">
              <button
                type="button"
                disabled={submittingResubmit}
                onClick={() => setResubmitTarget(null)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingResubmit}
                onClick={handleConfirmResubmit}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
              >
                {submittingResubmit ? 'Mengirim...' : 'Kirim Ulang ke DPA'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};

export const ProfilDpaScreen: React.FC = () => {
  const { user, studentMetrics, refreshStudentMetrics } = useAuth();

  useEffect(() => {
    refreshStudentMetrics();
  }, [refreshStudentMetrics]);

  const mhs = user?.mahasiswa_info;

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Profil Mahasiswa &amp; Dosen Pembimbing Akademik
        </h1>
      </header>
      <main className="p-page-margin grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
        {/* Kartu Profil Mahasiswa */}
        <section className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg">
            <Avatar
              name={user?.nama_lengkap || 'Mahasiswa'}
              sizeClass="w-16 h-16"
              shapeClass="rounded-xl"
            />
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                {user?.nama_lengkap || '-'}
              </h2>
              <p className="font-mono text-mono-sm text-accent tabular-nums">
                NIM {mhs?.nim || user?.username || '-'}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-gutter-md pt-gutter-md border-t border-outline">
            <div>
              <dt className="font-label text-label-sm text-text-muted">Program Studi</dt>
              <dd className="font-label text-label-md text-on-surface">
                {mhs?.nama_prodi || '-'}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Fakultas</dt>
              <dd className="font-label text-label-md text-on-surface">
                {mhs?.fakultas || 'Fakultas Sosial & Humaniora'}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Angkatan / Pedoman</dt>
              <dd className="font-label text-label-md text-on-surface tabular-nums">
                {mhs ? `${mhs.tahun_angkatan} (TA ${mhs.kode_tahun_akademik})` : '-'}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Target Poin KKN</dt>
              <dd className="font-label text-label-md text-accent tabular-nums">
                {`${studentMetrics.totalPoinSah.toFixed(2)} / ${studentMetrics.minimalPoinKkn.toFixed(2)} Poin`}
              </dd>
            </div>
          </dl>
        </section>

        {/* Kartu Dosen Pembimbing Akademik (DPA) */}
        <section className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg">
            <Avatar
              name={mhs?.dpa?.nama_lengkap || 'Dosen Pembimbing Akademik'}
              sizeClass="w-16 h-16"
              shapeClass="rounded-xl"
            />
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                {mhs?.dpa?.nama_lengkap || 'Belum Ditentukan'}
              </h2>
              <p className="font-mono text-mono-sm text-text-muted tabular-nums">
                ID / NIDN {mhs?.dpa?.username || '-'}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-gutter-md pt-gutter-md border-t border-outline">
            <div>
              <dt className="font-label text-label-sm text-text-muted">Peran Pembimbingan</dt>
              <dd className="font-label text-label-md text-on-surface">
                Dosen Pembimbing Akademik (DPA)
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Status Perwalian</dt>
              <dd className="font-label text-label-md text-success">Aktif (Validasi Tahap 1)</dd>
            </div>
            <div className="col-span-2">
              <dt className="font-label text-label-sm text-text-muted">Alur Pengesahan Kredit Poin</dt>
              <dd className="font-body text-body-sm text-on-surface">
                1. DPA ({mhs?.dpa?.nama_lengkap || 'Dosen Wali'}) → 2. Admin Kemahasiswaan FSH → 3. Kaprodi {mhs?.nama_prodi || ''}
              </dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
};

interface LogDecisionRow {
  logId: number;
  pengajuanId: number;
  namaMahasiswa: string;
  nim: string;
  namaProdi: string;
  namaAcara: string;
  bobotPoin: number;
  hasilValidasi: 'disetujui' | 'ditolak';
  alasanPenolakan: string | null;
  validatedAt: string;
  statusAlurSaatIni: string;
}

export const RiwayatValidasiScreen: React.FC = () => {
  const { activeRole } = useAuth();
  const { pushToast } = useSimAkm();

  const [rows, setRows] = useState<LogDecisionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [decisionFilter, setDecisionFilter] = useState<'all' | 'disetujui' | 'ditolak'>('all');

  const roleName = activeRole?.role_name || 'dpa';

  const fetchHistoryFromLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<any[]>(`/pengajuan/?active_role=${roleName}`);
      const extracted: LogDecisionRow[] = [];

      (Array.isArray(res.data) ? res.data : []).forEach((rawItem, idx) => {
        const item = normalizePengajuanItem(rawItem, idx);
        (item.logs || []).forEach((log) => {
          if (log.tahap_validasi === roleName) {
            extracted.push({
              logId: log.validasi_log_id,
              pengajuanId: item.pengajuan_poin_id,
              namaMahasiswa: item.nama_mahasiswa,
              nim: item.nim,
              namaProdi: item.nama_prodi,
              namaAcara: item.nama_acara,
              bobotPoin: Number(item.bobot_poin) || 0,
              hasilValidasi: log.hasil_validasi,
              alasanPenolakan: log.alasan_penolakan,
              validatedAt: log.validated_at,
              statusAlurSaatIni: item.status_validasi,
            });
          }
        });
      });

      extracted.sort(
        (a, b) => new Date(b.validatedAt).getTime() - new Date(a.validatedAt).getTime()
      );
      setRows(extracted);
    } catch {
      pushToast('Gagal memuat riwayat validasi dari server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [roleName]);

  useEffect(() => {
    fetchHistoryFromLogs();
  }, [fetchHistoryFromLogs]);

  const filteredRows = useMemo(() => {
    if (decisionFilter === 'all') return rows;
    return rows.filter((r) => r.hasilValidasi === decisionFilter);
  }, [rows, decisionFilter]);

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Riwayat Keputusan Validasi
          </h1>
          <p className="font-body text-body-sm text-text-muted">
            Log resmi keputusan verifikasi pada tahap{' '}
            <strong>{TAHAP_LABELS[roleName] || roleName}</strong>.
          </p>
        </div>

        <select
          aria-label="Filter Keputusan"
          value={decisionFilter}
          onChange={(e) => setDecisionFilter(e.target.value as 'all' | 'disetujui' | 'ditolak')}
          className="rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm font-label text-label-md"
        >
          <option value="all">Semua Keputusan ({rows.length})</option>
          <option value="disetujui">Disetujui</option>
          <option value="ditolak">Ditolak</option>
        </select>
      </header>

      <main className="p-page-margin">
        <section className="bg-surface-card border border-outline rounded-xl overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface border-b border-outline">
                <tr>
                  <th className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary">
                    Mahasiswa
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Kegiatan &amp; Catatan
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Poin
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Keputusan Tahap Ini
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Status Alur Saat Ini
                  </th>
                  <th className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary text-right">
                    Waktu Keputusan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-xl py-gutter-xl text-center text-text-muted">
                      Memuat log keputusan validasi...
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-xl py-gutter-xl text-center text-text-muted">
                      Belum ada keputusan validasi yang tercatat pada tahap{' '}
                      {TAHAP_LABELS[roleName] || roleName}.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => (
                    <tr key={`log-row-${row.logId}-${idx}`} className="hover:bg-surface">
                      <td className="px-gutter-xl py-gutter-lg">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-on-surface">
                            {row.namaMahasiswa}
                          </span>
                          <span className="font-mono text-mono-sm text-text-muted tabular-nums">
                            {row.nim} • {row.namaProdi}
                          </span>
                        </div>
                      </td>
                      <td className="px-gutter-lg py-gutter-lg">
                        <div className="flex flex-col gap-gutter-xs">
                          <span className="font-body text-body-md text-on-surface">
                            {row.namaAcara}
                          </span>
                          {row.alasanPenolakan && (
                            <span className="font-body text-body-sm text-error-text">
                              Catatan Penolakan: {row.alasanPenolakan}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-gutter-lg py-gutter-lg font-label text-label-lg tabular-nums">
                        {row.bobotPoin.toFixed(2)}
                      </td>
                      <td className="px-gutter-lg py-gutter-lg">
                        <span
                          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                            row.hasilValidasi === 'disetujui'
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-error-container text-on-error-container'
                          }`}
                        >
                          {row.hasilValidasi === 'disetujui' ? 'Disetujui' : 'Ditolak'}
                        </span>
                      </td>
                      <td className="px-gutter-lg py-gutter-lg font-label text-label-sm text-text-secondary whitespace-nowrap">
                        {STATUS_LABELS[row.statusAlurSaatIni] || row.statusAlurSaatIni}
                      </td>
                      <td className="px-gutter-xl py-gutter-lg font-mono text-mono-sm text-text-muted tabular-nums text-right whitespace-nowrap">
                        {new Date(row.validatedAt).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};