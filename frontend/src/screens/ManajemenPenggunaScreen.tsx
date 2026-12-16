import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { UserProfile } from '../context/AuthContext';
import api from '../services/api';
import { useSimAkm } from '../store/SimAkmContext';

type AdminSubTab = 'pengguna' | 'akademik';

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

interface TahunAkademikMeta {
  tahun_akademik_id: number;
  kode_tahun_akademik: string;
  tahun_angkatan: number;
  minimal_poin_kkn: string;
}

interface DpaMeta {
  user_id: number;
  username: string;
  nama_lengkap: string;
}

interface FakultasItem {
  fakultas_id: number;
  kode_fakultas: string;
  nama_fakultas: string;
  status: 'aktif' | 'nonaktif';
  jumlah_prodi: number;
}

interface ProdiItem {
  prodi_id: number;
  fakultas_id: number;
  kode_fakultas: string;
  nama_fakultas: string;
  kode_prodi: string;
  nama_prodi: string;
  status: 'aktif' | 'nonaktif';
  jumlah_mahasiswa: number;
}

const ROLE_DISPLAY: Record<string, string> = {
  mahasiswa: 'Mahasiswa',
  dpa: 'DPA',
  admin_kemahasiswaan: 'Admin Kemahasiswaan',
  kaprodi: 'Kaprodi',
  admin_master: 'Admin Master',
};

export const ManajemenPenggunaScreen: React.FC = () => {
  const { pushToast } = useSimAkm();

  const [activeTab, setActiveTab] = useState<AdminSubTab>('pengguna');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rolesMeta, setRolesMeta] = useState<RoleMeta[]>([]);
  const [prodiMeta, setProdiMeta] = useState<ProdiMeta[]>([]);
  const [taMeta, setTaMeta] = useState<TahunAkademikMeta[]>([]);
  const [dpaMeta, setDpaMeta] = useState<DpaMeta[]>([]);
  const [fakultasList, setFakultasList] = useState<FakultasItem[]>([]);
  const [prodiList, setProdiList] = useState<ProdiItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [prodiFilter, setProdiFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [fakultasFilter, setFakultasFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);

  // Side Drawer Multi-Role
  const [drawerUserId, setDrawerUserId] = useState<number | null>(null);
  const [addRoleId, setAddRoleId] = useState<number>(0);
  const [addProdiId, setAddProdiId] = useState<string>('');

  // Modal Tambah / Edit Pengguna
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRoleId, setFormRoleId] = useState<number>(0);
  const [formProdiId, setFormProdiId] = useState<string>('');
  const [formTaId, setFormTaId] = useState<string>('');
  const [formDpaId, setFormDpaId] = useState<string>('');

  // Modal Tambah / Edit Fakultas
  const [fakultasModalOpen, setFakultasModalOpen] = useState(false);
  const [editingFakultas, setEditingFakultas] = useState<FakultasItem | null>(null);
  const [fakKode, setFakKode] = useState('');
  const [fakNama, setFakNama] = useState('');

  // Modal Tambah / Edit Program Studi
  const [prodiModalOpen, setProdiModalOpen] = useState(false);
  const [editingProdi, setEditingProdi] = useState<ProdiItem | null>(null);
  const [prodiFakId, setProdiFakId] = useState<string>('');
  const [prodiKode, setProdiKode] = useState('');
  const [prodiNama, setProdiNama] = useState('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, metaRes, fakRes, prodiRes] = await Promise.all([
        api.get<UserProfile[]>(`/auth/admin/users/?include_inactive=${showInactive}`),
        api.get<{
          roles: RoleMeta[];
          prodi: ProdiMeta[];
          tahun_akademik: TahunAkademikMeta[];
          dpa_list: DpaMeta[];
        }>('/auth/admin/meta/'),
        api.get<FakultasItem[]>(`/auth/admin/fakultas/?include_inactive=${showInactive}`),
        api.get<ProdiItem[]>(`/auth/admin/prodi/?include_inactive=${showInactive}`),
      ]);
      setUsers(usersRes.data);
      setRolesMeta(metaRes.data.roles);
      setProdiMeta(metaRes.data.prodi);
      setTaMeta(metaRes.data.tahun_akademik || []);
      setDpaMeta(metaRes.data.dpa_list || []);
      setFakultasList(fakRes.data || []);
      setProdiList(prodiRes.data || []);

      if (metaRes.data.roles.length > 0) {
        setAddRoleId((prev) => prev || metaRes.data.roles[0].role_id);
        setFormRoleId((prev) => prev || metaRes.data.roles[0].role_id);
      }
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal memuat data master.', 'error');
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
        const matchProdi =
          u.roles.some((r) => String(r.prodi_id) === prodiFilter) ||
          String(u.mahasiswa_info?.prodi_id) === prodiFilter;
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

  const filteredProdiList = useMemo(() => {
    return prodiList.filter((p) => {
      if (fakultasFilter !== 'all' && String(p.fakultas_id) !== fakultasFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          p.nama_prodi.toLowerCase().includes(q) ||
          p.kode_prodi.toLowerCase().includes(q) ||
          p.nama_fakultas.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [prodiList, fakultasFilter, searchQuery]);

  const drawerUser = useMemo(
    () => users.find((u) => u.user_id === drawerUserId) ?? null,
    [users, drawerUserId]
  );

  const selectedRoleName = useMemo(() => {
    return rolesMeta.find((r) => r.role_id === formRoleId)?.nama_role || '';
  }, [rolesMeta, formRoleId]);

  const isMasterForm = selectedRoleName === 'admin_master';

  const selectedDrawerRoleName = useMemo(() => {
    return rolesMeta.find((r) => r.role_id === addRoleId)?.nama_role || '';
  }, [rolesMeta, addRoleId]);

  const isDrawerMasterRole = selectedDrawerRoleName === 'admin_master';

  const isMahasiswaForm = editingUser
    ? editingUser.roles.some((r) => r.role_name === 'mahasiswa') || Boolean(editingUser.mahasiswa_info)
    : selectedRoleName === 'mahasiswa';

  // --- ACTIONS PENGGUNA ---

  const openAddUserModal = () => {
    setEditingUser(null);
    setFormUsername('');
    setFormNama('');
    setFormPassword('sikma123');
    setFormRoleId(rolesMeta[0]?.role_id || 0);
    setFormProdiId(prodiMeta[0] ? String(prodiMeta[0].prodi_id) : '');
    setFormTaId(taMeta[0] ? String(taMeta[0].tahun_akademik_id) : '');
    setFormDpaId(dpaMeta[0] ? String(dpaMeta[0].user_id) : '');
    setUserModalOpen(true);
  };

  const openEditUserModal = (user: UserProfile) => {
    setEditingUser(user);
    setFormUsername(user.username);
    setFormNama(user.nama_lengkap);
    setFormPassword('');
    setFormProdiId(
      user.mahasiswa_info
        ? String(user.mahasiswa_info.prodi_id)
        : prodiMeta[0]
        ? String(prodiMeta[0].prodi_id)
        : ''
    );
    setFormTaId(
      user.mahasiswa_info
        ? String(user.mahasiswa_info.tahun_akademik_id)
        : taMeta[0]
        ? String(taMeta[0].tahun_akademik_id)
        : ''
    );
    setFormDpaId(
      user.mahasiswa_info
        ? String(user.mahasiswa_info.dpa.user_id)
        : dpaMeta[0]
        ? String(dpaMeta[0].user_id)
        : ''
    );
    setUserModalOpen(true);
  };

  const handleSaveUserModal = async () => {
    if (!formUsername.trim() || !formNama.trim()) {
      pushToast('Username (NIM/NIDN) dan Nama Lengkap wajib diisi.', 'error');
      return;
    }

    const mahasiswaPayload = isMahasiswaForm
      ? {
          nim: formUsername.trim(),
          prodi_id: formProdiId ? Number(formProdiId) : null,
          tahun_akademik_id: formTaId ? Number(formTaId) : null,
          dpa_user_id: formDpaId ? Number(formDpaId) : null,
        }
      : undefined;

    try {
      if (editingUser) {
        const body: Record<string, any> = {
          username: formUsername.trim(),
          nama_lengkap: formNama.trim(),
        };
        if (formPassword.trim()) body.password = formPassword.trim();
        if (mahasiswaPayload) body.mahasiswa_profile = mahasiswaPayload;

        await api.patch(`/auth/admin/users/${editingUser.user_id}/`, body);
        pushToast(`Data akun ${formNama.trim()} berhasil diperbarui.`, 'success');
      } else {
        await api.post('/auth/admin/users/', {
          username: formUsername.trim(),
          nama_lengkap: formNama.trim(),
          password: formPassword.trim() || 'sikma123',
          role_id: formRoleId || null,
          prodi_id: isMasterForm ? null : formProdiId ? Number(formProdiId) : null,
          mahasiswa_profile: mahasiswaPayload,
        });
        pushToast('Pengguna baru berhasil ditambahkan.', 'success');
      }
      setUserModalOpen(false);
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menyimpan data pengguna.', 'error');
    }
  };

  const handleToggleActiveUser = async (user: UserProfile) => {
    const nextStatus = user.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await api.patch(`/auth/admin/users/${user.user_id}/`, { status: nextStatus });
      pushToast(
        nextStatus === 'nonaktif'
          ? `Akun ${user.nama_lengkap} dinonaktifkan (soft delete).`
          : `Akun ${user.nama_lengkap} diaktifkan kembali.`,
        'info'
      );
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal mengubah status akun.', 'error');
    }
  };

  const handleAssignRole = async () => {
    if (!drawerUser || !addRoleId) return;
    try {
      const res = await api.post<UserProfile>(`/auth/admin/users/${drawerUser.user_id}/roles/`, {
        role_id: addRoleId,
        prodi_id: isDrawerMasterRole ? null : addProdiId ? Number(addProdiId) : null,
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

  // --- ACTIONS FAKULTAS ---

  const openAddFakultasModal = () => {
    setEditingFakultas(null);
    setFakKode('');
    setFakNama('');
    setFakultasModalOpen(true);
  };

  const openEditFakultasModal = (fak: FakultasItem) => {
    setEditingFakultas(fak);
    setFakKode(fak.kode_fakultas);
    setFakNama(fak.nama_fakultas);
    setFakultasModalOpen(true);
  };

  const handleSaveFakultas = async () => {
    if (!fakKode.trim() || !fakNama.trim()) {
      pushToast('Kode dan Nama Fakultas wajib diisi.', 'error');
      return;
    }
    try {
      if (editingFakultas) {
        await api.patch(`/auth/admin/fakultas/${editingFakultas.fakultas_id}/`, {
          kode_fakultas: fakKode.trim().toUpperCase(),
          nama_fakultas: fakNama.trim(),
        });
        pushToast('Data Fakultas berhasil diperbarui.', 'success');
      } else {
        await api.post('/auth/admin/fakultas/', {
          kode_fakultas: fakKode.trim().toUpperCase(),
          nama_fakultas: fakNama.trim(),
        });
        pushToast('Fakultas baru berhasil ditambahkan.', 'success');
      }
      setFakultasModalOpen(false);
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menyimpan data Fakultas.', 'error');
    }
  };

  const handleToggleFakultasStatus = async (fak: FakultasItem) => {
    const nextStatus = fak.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await api.patch(`/auth/admin/fakultas/${fak.fakultas_id}/`, { status: nextStatus });
      pushToast(
        nextStatus === 'nonaktif'
          ? `Fakultas ${fak.nama_fakultas} dinonaktifkan.`
          : `Fakultas ${fak.nama_fakultas} diaktifkan kembali.`,
        'info'
      );
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal mengubah status Fakultas.', 'error');
    }
  };

  // --- ACTIONS PROGRAM STUDI ---

  const openAddProdiModal = () => {
    const activeFaks = fakultasList.filter((f) => f.status === 'aktif');
    if (activeFaks.length === 0) {
      pushToast('Tambahkan Fakultas aktif terlebih dahulu sebelum membuat Program Studi.', 'info');
      return;
    }
    setEditingProdi(null);
    setProdiFakId(String(activeFaks[0].fakultas_id));
    setProdiKode('');
    setProdiNama('');
    setProdiModalOpen(true);
  };

  const openEditProdiModal = (prodi: ProdiItem) => {
    setEditingProdi(prodi);
    setProdiFakId(String(prodi.fakultas_id));
    setProdiKode(prodi.kode_prodi);
    setProdiNama(prodi.nama_prodi);
    setProdiModalOpen(true);
  };

  const handleSaveProdi = async () => {
    if (!prodiFakId || !prodiKode.trim() || !prodiNama.trim()) {
      pushToast('Fakultas induk, Kode Prodi, dan Nama Program Studi wajib diisi.', 'error');
      return;
    }
    try {
      if (editingProdi) {
        await api.patch(`/auth/admin/prodi/${editingProdi.prodi_id}/`, {
          fakultas_id: Number(prodiFakId),
          kode_prodi: prodiKode.trim().toUpperCase(),
          nama_prodi: prodiNama.trim(),
        });
        pushToast('Program Studi berhasil diperbarui.', 'success');
      } else {
        await api.post('/auth/admin/prodi/', {
          fakultas_id: Number(prodiFakId),
          kode_prodi: prodiKode.trim().toUpperCase(),
          nama_prodi: prodiNama.trim(),
        });
        pushToast('Program Studi baru berhasil ditambahkan.', 'success');
      }
      setProdiModalOpen(false);
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal menyimpan data Program Studi.', 'error');
    }
  };

  const handleToggleProdiStatus = async (prodi: ProdiItem) => {
    const nextStatus = prodi.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await api.patch(`/auth/admin/prodi/${prodi.prodi_id}/`, { status: nextStatus });
      pushToast(
        nextStatus === 'nonaktif'
          ? `Prodi ${prodi.nama_prodi} dinonaktifkan.`
          : `Prodi ${prodi.nama_prodi} diaktifkan kembali.`,
        'info'
      );
      fetchAll();
    } catch (err: any) {
      pushToast(err?.response?.data?.detail || 'Gagal mengubah status Program Studi.', 'error');
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Header & Sub-Tabs */}
      <header className="sticky top-0 z-20 bg-surface-card border-b border-outline px-page-margin pt-gutter-xl pb-0 flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Manajemen Pengguna, Fakultas &amp; Program Studi
            </h1>
            <p className="font-body text-body-sm text-text-muted">
              Kelola akun sivitas akademika, perwalian DPA, multi-peran, serta struktur Fakultas dan Program Studi.
            </p>
          </div>

          {activeTab === 'pengguna' ? (
            <button
              type="button"
              onClick={openAddUserModal}
              className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors duration-150 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                person_add
              </span>
              <span>Tambah Pengguna</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={openAddFakultasModal}
                className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-surface-card text-on-surface border border-outline font-label text-label-md hover:bg-surface-muted transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                  domain_add
                </span>
                <span>Tambah Fakultas</span>
              </button>
              <button
                type="button"
                onClick={openAddProdiModal}
                className="inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:bg-primary transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  add
                </span>
                <span>Tambah Program Studi</span>
              </button>
            </div>
          )}
        </div>

        {/* Sub-Tabs Navigation */}
        <div
          role="tablist"
          aria-label="Bagian Manajemen Pengguna dan Akademik"
          className="flex items-center gap-gutter-xl border-t border-outline pt-gutter-sm overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pengguna'}
            onClick={() => setActiveTab('pengguna')}
            className={`pb-gutter-md border-b-2 font-label text-label-lg whitespace-nowrap transition-colors ${
              activeTab === 'pengguna'
                ? 'border-accent text-accent'
                : 'border-transparent text-text-secondary hover:text-on-surface'
            }`}
          >
            Daftar Pengguna
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'akademik'}
            onClick={() => setActiveTab('akademik')}
            className={`pb-gutter-md border-b-2 font-label text-label-lg whitespace-nowrap transition-colors ${
              activeTab === 'akademik'
                ? 'border-accent text-accent'
                : 'border-transparent text-text-secondary hover:text-on-surface'
            }`}
          >
             Fakultas &amp; Program Studi
          </button>
        </div>
      </header>

      {/* TAB 1: DAFTAR PENGGUNA & MULTI-ROLE */}
      {activeTab === 'pengguna' && (
        <main className="p-page-margin flex flex-col gap-gutter-lg">
          {/* Filter Bar */}
          <div className="bg-surface-card border border-outline rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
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
                                  {user.mahasiswa_info
                                    ? ` • Angkatan ${user.mahasiswa_info.tahun_angkatan} • DPA: ${user.mahasiswa_info.dpa.nama_lengkap}`
                                    : ''}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-gutter-lg py-gutter-lg">
                            <div className="flex flex-wrap items-center gap-gutter-xs">
                              {user.roles.map((r) => {
                                const chipClass =
                                  r.role_name === 'admin_master'
                                    ? 'bg-primary text-on-primary'
                                    : r.role_name === 'kaprodi'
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
                                    {r.role_name === 'admin_master'
                                      ? 'Admin Master'
                                      : `${ROLE_DISPLAY[r.role_name] || r.role_name} - ${
                                          r.nama_prodi || 'Semua Prodi'
                                        }`}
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
                              className={`inline-flex items-center gap-gutter-xs px-gutter-md h-8 rounded-DEFAULT bg-surface-card font-label text-label-sm mr-gutter-xs ${
                                isDrawerSelected
                                  ? 'border border-accent text-accent hover:bg-accent-container'
                                  : 'border border-outline text-on-surface hover:bg-surface-muted'
                              }`}
                            >
                              Atur Role
                            </button>
                            <button
                              type="button"
                              title="Edit akun, reset password & profil mahasiswa"
                              aria-label={`Edit ${user.nama_lengkap}`}
                              onClick={() => openEditUserModal(user)}
                              className="w-8 h-8 rounded-DEFAULT text-text-secondary hover:bg-surface-muted inline-flex items-center justify-center mr-gutter-xs"
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              title={isActive ? 'Nonaktifkan akun' : 'Aktifkan kembali'}
                              aria-label={
                                isActive
                                  ? `Nonaktifkan ${user.nama_lengkap}`
                                  : `Aktifkan ${user.nama_lengkap}`
                              }
                              onClick={() => handleToggleActiveUser(user)}
                              className={`w-8 h-8 rounded-DEFAULT inline-flex items-center justify-center ${
                                isActive
                                  ? 'text-error-text hover:bg-error-container'
                                  : 'text-success hover:bg-success-container'
                              }`}
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                {isActive ? 'delete' : 'restore_from_trash'}
                              </span>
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
      )}

      {/* TAB 2: MASTER FAKULTAS & PROGRAM STUDI */}
      {activeTab === 'akademik' && (
        <main className="p-page-margin flex flex-col gap-gutter-xl">
          {/* Filter Bar */}
          <div className="bg-surface-card border border-outline rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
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
                  placeholder="Cari kode atau nama prodi..."
                  className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md focus:border-accent focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter Fakultas"
                value={fakultasFilter}
                onChange={(e) => setFakultasFilter(e.target.value)}
                className="rounded-DEFAULT border border-outline bg-surface text-on-surface font-label text-label-md px-gutter-md py-gutter-sm focus:border-accent focus:outline-none"
              >
                <option value="all">Semua Fakultas</option>
                {fakultasList.map((f) => (
                  <option key={f.fakultas_id} value={String(f.fakultas_id)}>
                    {f.kode_fakultas} — {f.nama_fakultas}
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

          {/* Bagian 1: Tabel Master Fakultas */}
          <section className="bg-surface-card border border-outline rounded-xl overflow-hidden">
            <div className="px-gutter-xl py-gutter-lg border-b border-outline flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Daftar Fakultas
                </h2>
                <p className="font-body text-body-sm text-text-muted">
                  Unit induk program studi di lingkungan kampus.
                </p>
              </div>
              <span className="font-label text-label-sm text-text-muted tabular-nums">
                {fakultasList.length} Fakultas
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface border-b border-outline">
                  <tr>
                    <th className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary">
                      Kode
                    </th>
                    <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                      Nama Fakultas
                    </th>
                    <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                      Prodi Aktif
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
                  {fakultasList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-gutter-xl py-gutter-lg text-center text-text-muted">
                        Belum ada data Fakultas.
                      </td>
                    </tr>
                  ) : (
                    fakultasList.map((fak) => {
                      const isActive = fak.status === 'aktif';
                      return (
                        <tr key={fak.fakultas_id} className="hover:bg-surface">
                          <td className="px-gutter-xl py-gutter-md font-mono text-mono-sm text-accent font-semibold">
                            {fak.kode_fakultas}
                          </td>
                          <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                            {fak.nama_fakultas}
                          </td>
                          <td className="px-gutter-lg py-gutter-md font-body text-body-md text-text-secondary tabular-nums">
                            {fak.jumlah_prodi} Prodi
                          </td>
                          <td className="px-gutter-lg py-gutter-md">
                            {isActive ? (
                              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-text-muted font-label text-label-sm">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-xl py-gutter-md text-right whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Edit ${fak.nama_fakultas}`}
                              onClick={() => openEditFakultasModal(fak)}
                              className="w-8 h-8 rounded-DEFAULT text-text-secondary hover:bg-surface-muted inline-flex items-center justify-center mr-gutter-xs"
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              title={isActive ? 'Nonaktifkan Fakultas' : 'Aktifkan Kembali'}
                              aria-label={isActive ? `Nonaktifkan ${fak.nama_fakultas}` : `Aktifkan ${fak.nama_fakultas}`}
                              onClick={() => handleToggleFakultasStatus(fak)}
                              className={`w-8 h-8 rounded-DEFAULT inline-flex items-center justify-center ${
                                isActive
                                  ? 'text-error-text hover:bg-error-container'
                                  : 'text-success hover:bg-success-container'
                              }`}
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                {isActive ? 'delete' : 'restore_from_trash'}
                              </span>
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

          {/* Bagian 2: Tabel Master Program Studi */}
          <section className="bg-surface-card border border-outline rounded-xl overflow-hidden">
            <div className="px-gutter-xl py-gutter-lg border-b border-outline flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Daftar Program Studi
                </h2>
                <p className="font-body text-body-sm text-text-muted">
                  Digunakan untuk pengelompokan mahasiswa, *scope* Kaprodi, dan *scope* DPA.
                </p>
              </div>
              <span className="font-label text-label-sm text-text-muted tabular-nums">
                {filteredProdiList.length} Program Studi
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface border-b border-outline">
                  <tr>
                    <th className="px-gutter-xl py-gutter-md font-label text-label-md text-text-secondary">
                      Kode Prodi
                    </th>
                    <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                      Nama Program Studi
                    </th>
                    <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                      Fakultas Induk
                    </th>
                    <th className="px-gutter-lg py-gutter-md font-label text-label-md text-text-secondary">
                      Mahasiswa Aktif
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
                  {filteredProdiList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-gutter-xl py-gutter-lg text-center text-text-muted">
                        Belum ada data Program Studi sesuai filter saat ini.
                      </td>
                    </tr>
                  ) : (
                    filteredProdiList.map((prodi) => {
                      const isActive = prodi.status === 'aktif';
                      return (
                        <tr key={prodi.prodi_id} className="hover:bg-surface">
                          <td className="px-gutter-xl py-gutter-md font-mono text-mono-sm text-accent font-semibold">
                            {prodi.kode_prodi}
                          </td>
                          <td className="px-gutter-lg py-gutter-md font-label text-label-lg text-on-surface">
                            {prodi.nama_prodi}
                          </td>
                          <td className="px-gutter-lg py-gutter-md font-body text-body-md text-text-secondary">
                            {prodi.kode_fakultas} — {prodi.nama_fakultas}
                          </td>
                          <td className="px-gutter-lg py-gutter-md font-body text-body-md text-text-secondary tabular-nums">
                            {prodi.jumlah_mahasiswa} Mahasiswa
                          </td>
                          <td className="px-gutter-lg py-gutter-md">
                            {isActive ? (
                              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-surface-muted text-text-muted font-label text-label-sm">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-xl py-gutter-md text-right whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Edit ${prodi.nama_prodi}`}
                              onClick={() => openEditProdiModal(prodi)}
                              className="w-8 h-8 rounded-DEFAULT text-text-secondary hover:bg-surface-muted inline-flex items-center justify-center mr-gutter-xs"
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              title={isActive ? 'Nonaktifkan Program Studi' : 'Aktifkan Kembali'}
                              aria-label={isActive ? `Nonaktifkan ${prodi.nama_prodi}` : `Aktifkan ${prodi.nama_prodi}`}
                              onClick={() => handleToggleProdiStatus(prodi)}
                              className={`w-8 h-8 rounded-DEFAULT inline-flex items-center justify-center ${
                                isActive
                                  ? 'text-error-text hover:bg-error-container'
                                  : 'text-success hover:bg-success-container'
                              }`}
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                {isActive ? 'delete' : 'restore_from_trash'}
                              </span>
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
      )}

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
                        Scope:{' '}
                        {r.role_name === 'admin_master'
                          ? 'Global Sistem'
                          : r.nama_prodi || 'Pilih Program Studi'}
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
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setAddRoleId(nextId);
                      const nextRole = rolesMeta.find((r) => r.role_id === nextId)?.nama_role;
                      if (nextRole === 'admin_master') setAddProdiId('');
                    }}
                    className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-label text-label-md px-gutter-md py-gutter-sm"
                  >
                    {rolesMeta.map((r) => (
                      <option key={r.role_id} value={r.role_id}>
                        {ROLE_DISPLAY[r.nama_role] || r.nama_role}
                      </option>
                    ))}
                  </select>

                  {!isDrawerMasterRole && (
                    <select
                      value={addProdiId}
                      onChange={(e) => setAddProdiId(e.target.value)}
                      className="w-full rounded-DEFAULT border border-outline bg-surface-card text-on-surface font-body text-body-md px-gutter-md py-gutter-sm"
                    >
                      <option value="">Pilih Program Studi</option>
                      {prodiMeta.map((p) => (
                        <option key={p.prodi_id} value={String(p.prodi_id)}>
                          {p.nama_prodi}
                        </option>
                      ))}
                    </select>
                  )}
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

      {/* Modal: Tambah / Edit Pengguna (+ Profil Mahasiswa & DPA) */}
      {userModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-lg rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto">
            <h3 className="font-headline text-headline-md text-on-surface">
              {editingUser ? 'Edit Akun & Reset Password' : 'Tambah Pengguna Baru'}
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
                  placeholder="cth. 25010099 atau 07100199"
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
                <label className="font-label text-label-md text-on-surface">
                  {editingUser ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password Awal'}
                </label>
                <input
                  type="text"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={editingUser ? 'Isi hanya untuk reset password' : 'sikma123'}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md"
                />
              </div>

              {!editingUser && (
                <div className={`grid grid-cols-1 ${isMasterForm ? '' : 'sm:grid-cols-2'} gap-gutter-md`}>
                  <div className="flex flex-col gap-gutter-xs">
                    <label className="font-label text-label-md text-on-surface">Role Awal</label>
                    <select
                      value={formRoleId}
                      onChange={(e) => {
                        const nextId = Number(e.target.value);
                        setFormRoleId(nextId);
                        const nextRole = rolesMeta.find((r) => r.role_id === nextId)?.nama_role;
                        if (nextRole === 'admin_master') setFormProdiId('');
                      }}
                      className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                    >
                      {rolesMeta.map((r) => (
                        <option key={r.role_id} value={r.role_id}>
                          {ROLE_DISPLAY[r.nama_role] || r.nama_role}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!isMasterForm && (
                    <div className="flex flex-col gap-gutter-xs">
                      <label className="font-label text-label-md text-on-surface">Scope Prodi</label>
                      <select
                        value={formProdiId}
                        onChange={(e) => setFormProdiId(e.target.value)}
                        className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                      >
                        <option value="">Pilih Program Studi</option>
                        {prodiMeta.map((p) => (
                          <option key={p.prodi_id} value={String(p.prodi_id)}>
                            {p.nama_prodi}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Bagian Khusus Profil Mahasiswa (Prodi, Angkatan, & Assign DPA) */}
              {isMahasiswaForm && (
                <div className="p-gutter-lg rounded-xl bg-surface border border-accent/40 flex flex-col gap-gutter-md">
                  <span className="font-label text-label-md text-accent uppercase">
                    Data Akademik Mahasiswa &amp; Perwalian DPA
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <label className="font-label text-label-sm text-on-surface">Program Studi</label>
                      <select
                        value={formProdiId}
                        onChange={(e) => setFormProdiId(e.target.value)}
                        className="rounded-DEFAULT border border-outline bg-surface-card px-gutter-md py-gutter-sm font-body text-body-sm"
                      >
                        {prodiMeta.map((p) => (
                          <option key={p.prodi_id} value={String(p.prodi_id)}>
                            {p.nama_prodi}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <label className="font-label text-label-sm text-on-surface">
                        Tahun Akademik / Angkatan
                      </label>
                      <select
                        value={formTaId}
                        onChange={(e) => setFormTaId(e.target.value)}
                        className="rounded-DEFAULT border border-outline bg-surface-card px-gutter-md py-gutter-sm font-body text-body-sm"
                      >
                        {taMeta.map((ta) => (
                          <option key={ta.tahun_akademik_id} value={String(ta.tahun_akademik_id)}>
                            TA {ta.kode_tahun_akademik} (Angkatan {ta.tahun_angkatan} — {Number(ta.minimal_poin_kkn)} Poin)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <label className="font-label text-label-sm text-on-surface">
                      Dosen Pembimbing Akademik (DPA)
                    </label>
                    <select
                      value={formDpaId}
                      onChange={(e) => setFormDpaId(e.target.value)}
                      className="rounded-DEFAULT border border-outline bg-surface-card px-gutter-md py-gutter-sm font-body text-body-sm"
                    >
                      {dpaMeta.map((d) => (
                        <option key={d.user_id} value={String(d.user_id)}>
                          {d.nama_lengkap} ({d.username})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <footer className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-outline">
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveUserModal}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                {editingUser ? 'Simpan Perubahan' : 'Simpan Pengguna'}
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah / Edit Fakultas */}
      {fakultasModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">
              {editingFakultas ? 'Edit Data Fakultas' : 'Tambah Fakultas Baru'}
            </h3>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Kode Fakultas</label>
                <input
                  type="text"
                  value={fakKode}
                  onChange={(e) => setFakKode(e.target.value)}
                  placeholder="cth. Soshum atau FT"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md uppercase"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Nama Fakultas</label>
                <input
                  type="text"
                  value={fakNama}
                  onChange={(e) => setFakNama(e.target.value)}
                  placeholder="cth. Fakultas Sosial dan Humaniora"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
            </div>
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setFakultasModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveFakultas}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Fakultas
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Tambah / Edit Program Studi */}
      {prodiModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-outline p-gutter-xl flex flex-col gap-gutter-lg">
            <h3 className="font-headline text-headline-md text-on-surface">
              {editingProdi ? 'Edit Program Studi' : 'Tambah Program Studi Baru'}
            </h3>
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Fakultas Induk</label>
                <select
                  value={prodiFakId}
                  onChange={(e) => setProdiFakId(e.target.value)}
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  {fakultasList
                    .filter((f) => f.status === 'aktif' || String(f.fakultas_id) === prodiFakId)
                    .map((f) => (
                      <option key={f.fakultas_id} value={String(f.fakultas_id)}>
                        {f.kode_fakultas} — {f.nama_fakultas}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Kode Program Studi</label>
                <input
                  type="text"
                  value={prodiKode}
                  onChange={(e) => setProdiKode(e.target.value)}
                  placeholder="cth. ILKOM atau EKOSY"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-mono text-body-md uppercase"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label className="font-label text-label-md text-on-surface">Nama Program Studi</label>
                <input
                  type="text"
                  value={prodiNama}
                  onChange={(e) => setProdiNama(e.target.value)}
                  placeholder="cth. S1 Ekonomi Syariah"
                  className="rounded-DEFAULT border border-outline px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>
            </div>
            <footer className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setProdiModalOpen(false)}
                className="px-gutter-lg h-10 rounded-DEFAULT border border-outline font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveProdi}
                className="px-gutter-lg h-10 rounded-DEFAULT bg-accent text-on-accent font-label text-label-md"
              >
                Simpan Program Studi
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};