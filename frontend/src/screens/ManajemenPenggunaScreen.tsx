import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { UserProfile } from '../context/AuthContext';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

interface RoleMeta {
  role_id: number;
  nama_role: string;
}

interface ProdiMeta {
  prodi_id: number;
  kode_prodi: string;
  nama_prodi: string;
  fakultas__nama_fakultas: string;
}

const ROLE_DISPLAY: Record<string, string> = {
  mahasiswa: 'Mahasiswa',
  dpa: 'DPA',
  admin_kemahasiswaan: 'Admin Kemahasiswaan',
  kaprodi: 'Kaprodi',
};

export const ManajemenPenggunaScreen: React.FC = () => {
  const { pushToast } = useSimAkm();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rolesMeta, setRolesMeta] = useState<RoleMeta[]>([]);
  const [prodiMeta, setProdiMeta] = useState<ProdiMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [prodiFilter, setProdiFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);

  // Side Drawer Multi-Role
  const [drawerUserId, setDrawerUserId] = useState<number | null>(null);
  const [addRoleId, setAddRoleId] = useState<number>(0);
  const [addProdiId, setAddProdiId] = useState<string>('');

  // Modal Tambah Pengguna
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [formUsername, setFormUsername] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formPassword, setFormPassword] = useState('sikma123');
  const [formRoleId, setFormRoleId] = useState<number>(0);
  const [formProdiId, setFormProdiId] = useState<string>('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, metaRes] = await Promise.all([
        api.get<UserProfile[]>(`/auth/admin/users/?include_inactive=${showInactive}`),
        api.get<{ roles: RoleMeta[]; prodi: ProdiMeta[] }>('/auth/admin/meta/'),
      ]);
      setUsers(usersRes.data);
      setRolesMeta(metaRes.data.roles);
      setProdiMeta(metaRes.data.prodi);
      if (metaRes.data.roles.length > 0) {
        setAddRoleId((prev) => prev || metaRes.data.roles[0].role_id);
        setFormRoleId((prev) => prev || metaRes.data.roles[0].role_id);
      }
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal memuat data pengguna.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (prodiFilter !== 'all') {
        const matchProdi = u.roles.some((r) => String(r.prodi_id) === prodiFilter);
        if (!matchProdi) return false;
      }
      if (roleFilter !== 'all') {
        const hasRole = u.roles.some((r) => r.role_name === roleFilter);
        if (!hasRole) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          u.nama_lengkap.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [users, prodiFilter, roleFilter, searchQuery]);

  const drawerUser = useMemo(
    () => users.find((u) => u.user_id === drawerUserId) ?? null,
    [users, drawerUserId]
  );

  const handleCreateUser = async () => {
    if (!formUsername.trim() || !formNama.trim()) {
      pushToast('Username (NIM/NIDN) dan Nama Lengkap wajib diisi.', 'error');
      return;
    }
    try {
      await api.post('/auth/admin/users/', {
        username: formUsername.trim(),
        nama_lengkap: formNama.trim(),
        password: formPassword || 'sikma123',
        role_id: formRoleId || null,
        prodi_id: formProdiId ? Number(formProdiId) : null,
      });
      pushToast('Pengguna baru berhasil ditambahkan.', 'success');
      setFormUsername('');
      setFormNama('');
      setUserModalOpen(false);
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menambahkan pengguna.', 'error');
    }
  };

  const handleAssignRole = async () => {
    if (!drawerUser || !addRoleId) return;
    try {
      const res = await api.post<UserProfile>(`/auth/admin/users/${drawerUser.user_id}/roles/`, {
        role_id: addRoleId,
        prodi_id: addProdiId ? Number(addProdiId) : null,
      });
      setUsers((prev) => prev.map((u) => (u.user_id === drawerUser.user_id ? res.data : u)));
      pushToast('Jabatan / role berhasil ditambahkan.', 'success');
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menambahkan role.', 'error');
    }
  };

  const handleRemoveRole = async (userRoleId: number) => {
    if (!drawerUser) return;
    try {
      const res = await api.delete<UserProfile>(
        `/auth/admin/users/${drawerUser.user_id}/roles/?user_role_id=${userRoleId}`
      );
      setUsers((prev) => prev.map((u) => (u.user_id === drawerUser.user_id ? res.data : u)));
      pushToast('Role berhasil dihapus (soft delete).', 'info');
    } catch {
      pushToast('Gagal menghapus role.', 'error');
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Header & Filter Bar */}
      <header className="bg-surface-card border-b border-outline px-page-margin py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Manajemen Pengguna &amp; Hak Akses
            </h1>
            <p className="font-body text-body-sm text-text-muted">
              Kelola akun sivitas akademika, penugasan multi-peran (DPA, Kaprodi, Admin), dan cakupan prodi.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setUserModalOpen(true)}
            className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors duration-150 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              person_add
            </span>
            <span>Tambah Pengguna</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-outline">
          <div className="flex flex-wrap items-center gap-gutter-md flex-1">
            <div className="relative min-w-64 flex-1 max-w-xs">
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
                placeholder="Cari nama atau username..."
                aria-label="Cari nama atau username"
                className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <select
              aria-label="Filter Prodi"
              value={prodiFilter}
              onChange={(e) => setProdiFilter(e.target.value)}
              className="rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="all">Semua Prodi</option>
              {prodiMeta.map((p) => (
                <option key={p.prodi_id} value={String(p.prodi_id)}>
                  {p.nama_prodi}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="all">Semua Role</option>
              {rolesMeta.map((r) => (
                <option key={r.role_id} value={r.nama_role}>
                  {ROLE_DISPLAY[r.nama_role] || r.nama_role}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded text-accent focus:ring-accent"
            />
            <span className="font-label text-label-md text-text-secondary whitespace-nowrap">
              Tampilkan Data Nonaktif
            </span>
          </label>
        </div>
      </header>

      {/* Main Data Table Card */}
      <main className="p-page-margin">
        <section className="bg-surface-card border border-outline rounded-xl overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface border-b border-outline">
                <tr>
                  <th scope="col" className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary">
                    Pengguna
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Role &amp; Scope Prodi
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                    Status Akun
                  </th>
                  <th scope="col" className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-gutter-xl py-gutter-xl text-center text-text-muted">
                      Memuat daftar pengguna...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-gutter-xl py-gutter-xl text-center">
                      <p className="font-body text-body-md text-text-muted">
                        Tidak ditemukan pengguna sesuai filter saat ini.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isDrawerSelected = drawerUserId === user.user_id;
                    const isActive = user.status === 'aktif';
                    return (
                      <tr
                        key={user.user_id}
                        className={isDrawerSelected ? 'bg-primary-container' : 'hover:bg-surface'}
                      >
                        <td className="px-gutter-xl py-gutter-lg">
                          <div className="flex items-center gap-gutter-md">
                            <Avatar
                              name={user.nama_lengkap}
                              sizeClass="w-10 h-10"
                              bgClass={isActive ? 'bg-primary-container' : 'bg-surface-muted'}
                              textClass={isActive ? 'text-primary' : 'text-text-muted'}
                            />
                            <div className="flex flex-col">
                              <span className="font-label text-label-lg text-on-surface">
                                {user.nama_lengkap}
                              </span>
                              <span className="font-mono text-mono-sm text-text-muted tabular-nums">
                                {user.username}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-lg">
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            {user.roles.map((r) => {
                              const chipClass =
                                r.role_name === 'kaprodi'
                                  ? 'bg-accent text-on-accent'
                                  : r.role_name === 'admin_kemahasiswaan'
                                  ? 'bg-warning-container text-on-warning-container'
                                  : r.role_name === 'dpa'
                                  ? 'bg-surface-card border border-accent text-accent'
                                  : 'bg-primary-container text-on-primary-container';
                              return (
                                <span
                                  key={r.user_role_id}
                                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${chipClass}`}
                                >
                                  {ROLE_DISPLAY[r.role_name] || r.role_name} -{' '}
                                  {r.nama_prodi || 'Fakultas FSH'}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-lg">
                          {isActive ? (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                              <span>Aktif</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-text-muted font-label text-label-sm whitespace-nowrap">
                              Nonaktif
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-xl py-gutter-lg text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDrawerUserId(user.user_id)}
                            className={`inline-flex items-center gap-gutter-xs px-gutter-md h-8 rounded-DEFAULT bg-surface-card font-label text-label-sm ${
                              isDrawerSelected
                                ? 'border border-accent text-accent hover:bg-accent-container'
                                : 'border border-outline text-on-surface hover:bg-surface-muted'
                            }`}
                          >
                            Atur Role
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

      {/* Side Drawer Overlay (Atur Multi-Role & Scope Prodi) */}
      {drawerUser && (
        <div className="fixed inset-0 z-40 bg-primary/30 flex justify-end">
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            className="w-full max-w-md min-h-screen bg-surface-card border-l border-outline shadow-sm flex flex-col justify-between overflow-y-auto"
          >
            <div className="flex flex-col">
              <header className="p-gutter-xl border-b border-outline flex items-center justify-between gap-gutter-md">
                <h2 id="drawer-title" className="font-headline text-headline-md text-on-surface">
                  Atur Multi-Role &amp; Scope Prodi
                </h2>
                <button
                  type="button"
                  aria-label="Tutup panel"
                  onClick={() => setDrawerUserId(null)}
                  className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-text-muted hover:bg-surface-muted"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </header>

              <div className="p-gutter-xl bg-surface border-b border-outline flex items-center gap-gutter-md">
                <Avatar name={drawerUser.nama_lengkap} sizeClass="w-12 h-12" />
                <div className="flex flex-col min-w-0">
                  <h3 className="font-title text-title-md text-on-surface truncate">
                    {drawerUser.nama_lengkap}
                  </h3>
                  <p className="font-mono text-mono-sm text-text-muted tabular-nums truncate">
                    Username: {drawerUser.username}
                  </p>
                </div>
              </div>

              <div className="p-gutter-xl flex flex-col gap-gutter-lg">
                <span className="font-label text-label-md text-text-secondary uppercase">
                  Daftar Penugasan Jabatan Aktif ({drawerUser.roles.length})
                </span>

                {drawerUser.roles.map((r) => (
                  <div
                    key={r.user_role_id}
                    className="rounded-xl border border-outline bg-surface p-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-on-surface">
                        {ROLE_DISPLAY[r.role_name] || r.role_name}
                      </span>
                      <span className="font-body text-body-sm text-text-muted">
                        Scope: {r.nama_prodi || 'Fakultas FSH (Lintas Prodi)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Hapus role"
                      onClick={() => handleRemoveRole(r.user_role_id)}
                      className="w-8 h-8 rounded-DEFAULT text-error-text hover:bg-error-container flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>
                ))}

                {/* Form Tambah Role Baru ke User */}
                <div className="pt-gutter-md border-t border-outline flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface">
                    Tambah Jabatan / Role Baru
                  </span>
                  <select
                    value={addRoleId}
                    onChange={(e) => setAddRoleId(Number(e.target.value))}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-label text-label-md px-gutter-md py-gutter-sm"
                  >
                    {rolesMeta.map((r) => (
                      <option key={r.role_id} value={r.role_id}>
                        {ROLE_DISPLAY[r.nama_role] || r.nama_role}
                      </option>
                    ))}
                  </select>
                  <select
                    value={addProdiId}
                    onChange={(e) => setAddProdiId(e.target.value)}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm"
                  >
                    <option value="">Fakultas FSH (Lintas Prodi / Admin)</option>
                    {prodiMeta.map((p) => (
                      <option key={p.prodi_id} value={String(p.prodi_id)}>
                        {p.nama_prodi}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAssignRole}
                    className="w-full inline-flex items-center justify-center gap-gutter-xs h-10 px-gutter-md rounded-DEFAULT bg-accent text-on-accent font-label text-label-md hover:bg-primary"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      add
                    </span>
                    <span>Tambahkan Jabatan</span>
                  </button>
                </div>
              </div>
            </div>

            <footer className="p-gutter-xl border-t border-outline bg-surface flex items-center justify-end">
              <button
                type="button"
                onClick={() => setDrawerUserId(null)}
                className="inline-flex items-center justify-center h-10 px-gutter-lg rounded-DEFAULT bg-surface-card text-on-surface border border-outline font-label text-label-lg hover:bg-surface-muted"
              >
                Selesai
              </button>
            </footer>
          </aside>
        </div>
      )}

      {/* Modal: Tambah Pengguna */}
      {userModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">
              Tambah Pengguna Baru
            </h3>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">
                  Username (NIM / NIDN / NIP)
                </label>
                <input
                  type="text"
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  placeholder="cth. 07100199"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">
                  Nama Lengkap &amp; Gelar
                </label>
                <input
                  type="text"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="cth. Dr. Rina Kusuma, M.Kom."
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Password Awal</label>
                <input
                  type="text"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Role Awal</label>
                <select
                  value={formRoleId}
                  onChange={(e) => setFormRoleId(Number(e.target.value))}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  {rolesMeta.map((r) => (
                    <option key={r.role_id} value={r.role_id}>
                      {ROLE_DISPLAY[r.nama_role] || r.nama_role}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Scope Prodi</label>
                <select
                  value={formProdiId}
                  onChange={(e) => setFormProdiId(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  <option value="">Fakultas FSH (Lintas Prodi)</option>
                  {prodiMeta.map((p) => (
                    <option key={p.prodi_id} value={String(p.prodi_id)}>
                      {p.nama_prodi}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateUser}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Pengguna
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};