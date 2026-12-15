import React, { useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { NotificationBell } from '../components/NotificationBell';
import { AVATAR_DOSEN, AVATAR_MAHASISWA } from '../data/initialData';
import { useSimAkm } from '../store/SimAkmContext';

export const RiwayatPengajuanScreen: React.FC = () => {
  const { submissions, setActiveScreen, resubmitRejected } = useSimAkm();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const items = useMemo(() => {
    return submissions.filter((s) => {
      if (s.mahasiswaNim !== '25010012' || s.id.startsWith('val-')) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !s.namaAcara.toLowerCase().includes(q) &&
          !s.unsur.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [submissions, statusFilter, search]);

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
            placeholder="Cari nama kegiatan atau unsur..."
            className="w-full sm:w-80 rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm font-body text-body-md"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-DEFAULT border border-outline bg-surface px-gutter-md py-gutter-sm font-label text-label-md"
          >
            <option value="all">Semua Status</option>
            <option value="Menunggu DPA">Menunggu DPA</option>
            <option value="Menunggu Admin">Menunggu Admin</option>
            <option value="Menunggu Kaprodi">Menunggu Kaprodi</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Ditolak">Ditolak</option>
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
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={item.status === 'Ditolak' ? 'bg-error-container' : 'hover:bg-surface'}
                  >
                    <td className="px-gutter-xl py-gutter-lg">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg text-on-surface">
                          {item.namaAcara}
                        </span>
                        <span className="font-body text-body-sm text-text-muted">
                          {item.unsur} • {item.tingkat} ({item.peran})
                        </span>
                        {item.alasanPenolakan && (
                          <span className="font-body text-body-sm text-error-text">
                            Catatan: {item.alasanPenolakan}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-lg py-gutter-lg">
                      <span className="px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                        Sem {item.semester}
                      </span>
                    </td>
                    <td className="px-gutter-lg py-gutter-lg font-body text-body-md text-text-secondary tabular-nums whitespace-nowrap">
                      {item.tanggalDisplay}
                    </td>
                    <td className="px-gutter-lg py-gutter-lg font-label text-label-lg text-on-surface tabular-nums">
                      {item.poin.toFixed(2)}
                    </td>
                    <td className="px-gutter-lg py-gutter-lg">
                      <span
                        className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                          item.status === 'Disetujui'
                            ? 'bg-success-container text-on-success-container'
                            : item.status === 'Ditolak'
                            ? 'bg-surface-card text-error-text border border-error'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-gutter-xl py-gutter-lg text-right">
                      {item.status === 'Ditolak' ? (
                        <button
                          type="button"
                          onClick={() => resubmitRejected(item.id)}
                          className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-accent text-on-accent font-label text-label-sm"
                        >
                          Ajukan Ulang
                        </button>
                      ) : (
                        <span className="font-label text-label-sm text-text-muted">Tercatat</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};

export const KatalogRubrikScreen: React.FC = () => {
  const { rubricUnsur, selectedAcademicYear, setActiveScreen, persona } = useSimAkm();

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg flex items-center justify-between gap-gutter-lg flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Katalog Rubrik Poin
          </h1>
          <span className="px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md">
            Pedoman TA {selectedAcademicYear}
          </span>
        </div>
        {persona === 'mahasiswa' && (
          <button
            type="button"
            onClick={() => setActiveScreen('pengajuan')}
            className="inline-flex items-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Ajukan dari Katalog</span>
          </button>
        )}
      </header>

      <main className="p-page-margin flex flex-col gap-gutter-xl">
        {rubricUnsur
          .filter((u) => u.aktif)
          .map((unsur) => (
            <section
              key={unsur.id}
              className="bg-surface-card border border-outline rounded-xl overflow-hidden"
            >
              <div className="px-gutter-xl py-gutter-lg bg-surface border-b border-outline">
                <h2 className="font-headline text-headline-md text-on-surface">
                  {unsur.kode}: {unsur.nama}
                </h2>
              </div>
              <div className="divide-y divide-outline">
                {unsur.subUnsur
                  .filter((su) => su.aktif)
                  .map((sub) => (
                    <div key={sub.id} className="p-gutter-xl flex flex-col gap-gutter-lg">
                      <h3 className="font-title text-title-md text-accent">{sub.nama}</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                        {sub.kegiatan
                          .filter((k) => k.aktif)
                          .map((act) => (
                            <div
                              key={act.id}
                              className="rounded-lg border border-outline bg-surface p-gutter-lg flex flex-col gap-gutter-sm"
                            >
                              <span className="font-label text-label-lg text-on-surface">
                                {act.nama}
                              </span>
                              <ul className="flex flex-col gap-gutter-xs">
                                {act.rubrik
                                  .filter((r) => r.aktif)
                                  .map((r) => (
                                    <li
                                      key={r.id}
                                      className="flex items-center justify-between gap-gutter-sm text-body-sm border-t border-outline/60 pt-gutter-xs"
                                    >
                                      <span className="text-text-secondary">
                                        {r.tingkat} — {r.peran}
                                      </span>
                                      <span className="font-mono text-mono-sm text-accent font-semibold tabular-nums">
                                        {r.poin.toFixed(2)} Poin
                                      </span>
                                    </li>
                                  ))}
                              </ul>
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          ))}
      </main>
    </div>
  );
};

export const ProfilDpaScreen: React.FC = () => {
  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Profil Mahasiswa &amp; Dosen Pembimbing Akademik
        </h1>
      </header>
      <main className="p-page-margin grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
        <section className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg">
            <Avatar
              src={AVATAR_MAHASISWA}
              name="Nadia Kusuma Putri"
              sizeClass="w-16 h-16"
              shapeClass="rounded-xl"
            />
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Nadia Kusuma Putri
              </h2>
              <p className="font-mono text-mono-sm text-accent tabular-nums">NIM 25010012</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-gutter-md pt-gutter-md border-t border-outline">
            <div>
              <dt className="font-label text-label-sm text-text-muted">Program Studi</dt>
              <dd className="font-label text-label-md text-on-surface">S1 Teknik Informatika</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Angkatan</dt>
              <dd className="font-label text-label-md text-on-surface tabular-nums">2025/2026</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Semester Berjalan</dt>
              <dd className="font-label text-label-md text-on-surface">Semester 3</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-muted">Email Institusi</dt>
              <dd className="font-body text-body-sm text-on-surface">
                nadia.kusuma@mhs.univ.ac.id
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-surface-card border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg">
            <Avatar
              src={AVATAR_DOSEN}
              name="Dr. Hendra Wijaya, M.Kom."
              sizeClass="w-16 h-16"
              shapeClass="rounded-xl"
            />
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Dr. Hendra Wijaya, M.Kom.
              </h2>
              <p className="font-mono text-mono-sm text-text-muted tabular-nums">
                NIDN 0412087802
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
              <dt className="font-label text-label-sm text-text-muted">Jadwal Konsultasi</dt>
              <dd className="font-label text-label-md text-on-surface">
                Selasa &amp; Kamis, 10:00–12:00
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="font-label text-label-sm text-text-muted">Email Dosen</dt>
              <dd className="font-body text-body-sm text-on-surface">hendra.wijaya@univ.ac.id</dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
};

export const RiwayatValidasiScreen: React.FC = () => {
  const { submissions } = useSimAkm();

  const completed = submissions.filter(
    (s) => s.status === 'Disetujui' || s.status === 'Ditolak'
  );

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin py-gutter-lg">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Riwayat Keputusan Validasi
        </h1>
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
                    Kegiatan
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Poin
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Keputusan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {completed.map((s) => (
                  <tr key={s.id} className="hover:bg-surface">
                    <td className="px-gutter-xl py-gutter-lg">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-on-surface">
                          {s.mahasiswaNama}
                        </span>
                        <span className="font-mono text-mono-sm text-text-muted tabular-nums">
                          {s.mahasiswaNim} • {s.mahasiswaProdi}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-lg py-gutter-lg">
                      <span className="font-body text-body-md text-on-surface">{s.namaAcara}</span>
                    </td>
                    <td className="px-gutter-lg py-gutter-lg font-label text-label-lg tabular-nums">
                      {s.poin.toFixed(2)}
                    </td>
                    <td className="px-gutter-lg py-gutter-lg">
                      <span
                        className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${
                          s.status === 'Disetujui'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};
