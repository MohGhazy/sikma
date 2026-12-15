import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AcademicYearConfig,
  AppNotification,
  AppScreen,
  MasterDocumentType,
  PortalPersona,
  RubricActivity,
  RubricRow,
  RubricUnsur,
  StudentSubRole,
  Submission,
  UserAccount,
  UserRoleAssignment,
  ValidatorMode,
} from '../types/simakm';
import {
  AVATAR_MAHASISWA,
  INITIAL_ACADEMIC_YEARS,
  INITIAL_DOCUMENT_TYPES,
  INITIAL_NOTIFICATIONS,
  INITIAL_RUBRIC_UNSUR,
  INITIAL_SUBMISSIONS,
  INITIAL_USERS,
} from '../data/initialData';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface PersistedState {
  academicYears: AcademicYearConfig[];
  selectedAcademicYear: string;
  documentTypes: MasterDocumentType[];
  rubricUnsur: RubricUnsur[];
  submissions: Submission[];
  users: UserAccount[];
  notifications: AppNotification[];
}

interface SimAkmContextValue extends PersistedState {
  activeScreen: AppScreen;
  setActiveScreen: (screen: AppScreen) => void;
  persona: PortalPersona;
  setPersona: (persona: PortalPersona) => void;
  studentSubRole: StudentSubRole;
  setStudentSubRole: (role: StudentSubRole) => void;
  validatorMode: ValidatorMode;
  setValidatorMode: (mode: ValidatorMode) => void;
  switchPortal: (persona: PortalPersona, targetScreen?: AppScreen) => void;
  setSelectedAcademicYear: (yearId: string) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;

  // Submission & Validation actions
  submitActivity: (payload: {
    semester: number;
    unsur: string;
    subUnsur: string;
    namaKegiatan: string;
    tingkat: string;
    peran: string;
    poin: number;
    namaAcara: string;
    tanggal: string;
    bukti: Submission['bukti'];
  }) => void;
  approveSubmission: (submissionId: string, mode: ValidatorMode, note?: string) => void;
  rejectSubmission: (submissionId: string, mode: ValidatorMode, reason: string) => void;
  resubmitRejected: (submissionId: string) => void;

  // Rubric actions
  addUnsur: (kode: string, nama: string) => void;
  updateUnsurName: (unsurId: string, nama: string) => void;
  addSubUnsur: (unsurId: string, nama: string) => void;
  updateSubUnsurName: (unsurId: string, subUnsurId: string, nama: string) => void;
  addActivity: (unsurId: string, subUnsurId: string, nama: string) => void;
  toggleActivityActive: (unsurId: string, subUnsurId: string, activityId: string) => void;
  deleteActivity: (unsurId: string, subUnsurId: string, activityId: string) => void;
  toggleActivitySemester: (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    semester: number
  ) => void;
  addRubricRow: (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    row: Omit<RubricRow, 'id'>
  ) => void;
  updateRubricRow: (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    rowId: string,
    updates: Partial<RubricRow>
  ) => void;
  deleteRubricRow: (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    rowId: string
  ) => void;
  copyFromPreviousYear: () => void;
  addDocumentType: (doc: Omit<MasterDocumentType, 'id'>) => void;
  updateAcademicYearMinPoints: (yearId: string, minPoinKKN: number) => void;

  // User actions
  addUser: (user: Omit<UserAccount, 'id' | 'terakhirDiubah'>) => void;
  updateUser: (userId: string, updates: Partial<UserAccount>) => void;
  toggleUserActive: (userId: string) => void;
  saveUserRoles: (userId: string, roles: UserRoleAssignment[]) => void;

  // Notifications
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'simakm_app_state_v1';

const DEFAULT_PERSISTED: PersistedState = {
  academicYears: INITIAL_ACADEMIC_YEARS,
  selectedAcademicYear: '2025/2026',
  documentTypes: INITIAL_DOCUMENT_TYPES,
  rubricUnsur: INITIAL_RUBRIC_UNSUR,
  submissions: INITIAL_SUBMISSIONS,
  users: INITIAL_USERS,
  notifications: INITIAL_NOTIFICATIONS,
};

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function formatDateIndonesian(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const day = parts[2].padStart(2, '0');
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

function formatNowTimestamp(): string {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = MONTH_NAMES[now.getMonth()];
  const year = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      academicYears: parsed.academicYears ?? DEFAULT_PERSISTED.academicYears,
      selectedAcademicYear:
        parsed.selectedAcademicYear ?? DEFAULT_PERSISTED.selectedAcademicYear,
      documentTypes: parsed.documentTypes ?? DEFAULT_PERSISTED.documentTypes,
      rubricUnsur: parsed.rubricUnsur ?? DEFAULT_PERSISTED.rubricUnsur,
      submissions: parsed.submissions ?? DEFAULT_PERSISTED.submissions,
      users: parsed.users ?? DEFAULT_PERSISTED.users,
      notifications: parsed.notifications ?? DEFAULT_PERSISTED.notifications,
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

const SimAkmContext = createContext<SimAkmContextValue | null>(null);

export const SimAkmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeScreen, setActiveScreenState] = useState<AppScreen>('dashboard');
  const [persona, setPersona] = useState<PortalPersona>('mahasiswa');
  const [studentSubRole, setStudentSubRole] = useState<StudentSubRole>('Mahasiswa');
  const [validatorMode, setValidatorMode] = useState<ValidatorMode>('Kaprodi');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const pushToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const setActiveScreen = (screen: AppScreen) => {
    setActiveScreenState(screen);
    if (screen === 'validasi' || screen === 'riwayat-validasi') {
      setPersona('validator');
    } else if (screen === 'rubrik' || screen === 'pengguna') {
      setPersona('admin');
    } else if (
      screen === 'dashboard' ||
      screen === 'pengajuan' ||
      screen === 'riwayat' ||
      screen === 'katalog' ||
      screen === 'profil'
    ) {
      if (persona !== 'mahasiswa' && screen !== 'dashboard' && screen !== 'katalog') {
        setPersona('mahasiswa');
      }
    }
  };

  const switchPortal = (nextPersona: PortalPersona, targetScreen?: AppScreen) => {
    setPersona(nextPersona);
    if (targetScreen) {
      setActiveScreenState(targetScreen);
      return;
    }
    if (nextPersona === 'mahasiswa') setActiveScreenState('dashboard');
    else if (nextPersona === 'validator') setActiveScreenState('validasi');
    else setActiveScreenState('rubrik');
  };

  const setSelectedAcademicYear = (yearId: string) => {
    setState((prev) => ({ ...prev, selectedAcademicYear: yearId }));
  };

  const submitActivity: SimAkmContextValue['submitActivity'] = (payload) => {
    const nowLabel = '11 Des 2026';
    const newSub: Submission = {
      id: `sub-${Date.now()}`,
      mahasiswaNama: 'Nadia Kusuma Putri',
      mahasiswaNim: '25010012',
      mahasiswaProdi: 'S1 Teknik Informatika',
      mahasiswaAngkatan: '2025/2026',
      mahasiswaAvatar: AVATAR_MAHASISWA,
      namaAcara: payload.namaAcara,
      unsur: payload.unsur,
      subUnsur: payload.subUnsur,
      namaKegiatan: payload.namaKegiatan,
      tingkat: payload.tingkat,
      peran: payload.peran,
      semester: payload.semester,
      tanggal: payload.tanggal,
      tanggalDisplay: formatDateIndonesian(payload.tanggal),
      tanggalAjuanDisplay: nowLabel,
      poin: payload.poin,
      status: 'Menunggu DPA',
      bukti: payload.bukti,
      logValidasi: [],
    };
    setState((prev) => ({
      ...prev,
      submissions: [newSub, ...prev.submissions],
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: 'Pengajuan Baru Terkirim',
          message: `"${payload.namaAcara}" (+${payload.poin.toFixed(2)} poin) menunggu verifikasi DPA.`,
          time: formatNowTimestamp(),
          read: false,
          targetScreen: 'validasi',
        },
        ...prev.notifications,
      ],
    }));
    pushToast('Pengajuan kegiatan berhasil dikirim ke DPA.');
    setPersona('mahasiswa');
    setActiveScreenState('dashboard');
  };

  const approveSubmission = (submissionId: string, mode: ValidatorMode, note?: string) => {
    const timestamp = formatNowTimestamp();
    setState((prev) => {
      const updated = prev.submissions.map((sub) => {
        if (sub.id !== submissionId) return sub;
        let nextStatus = sub.status;
        let tahap: 'DPA' | 'Admin Kemahasiswaan' | 'Kaprodi' =
          mode === 'DPA' ? 'DPA' : 'Kaprodi';
        if (sub.status === 'Menunggu DPA') {
          nextStatus = 'Menunggu Admin';
          tahap = 'DPA';
        } else if (sub.status === 'Menunggu Admin') {
          nextStatus = 'Menunggu Kaprodi';
          tahap = 'Admin Kemahasiswaan';
        } else if (sub.status === 'Menunggu Kaprodi') {
          nextStatus = 'Disetujui';
          tahap = 'Kaprodi';
        }
        return {
          ...sub,
          status: nextStatus,
          logValidasi: [
            ...sub.logValidasi,
            {
              id: `log-${Date.now()}`,
              tahap,
              validatorNama: 'Dr. Hendra Wijaya, M.Kom.',
              keputusan: 'Disetujui' as const,
              catatan:
                note ||
                (tahap === 'Kaprodi'
                  ? 'Disahkan dan ditambahkan ke akumulasi kredit poin mahasiswa'
                  : 'Menyetujui kelayakan akademik'),
              waktu: timestamp,
            },
          ],
        };
      });
      return { ...prev, submissions: updated };
    });
    pushToast('Pengajuan berhasil disetujui.');
  };

  const rejectSubmission = (submissionId: string, mode: ValidatorMode, reason: string) => {
    const timestamp = formatNowTimestamp();
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((sub) => {
        if (sub.id !== submissionId) return sub;
        const tahap: 'DPA' | 'Kaprodi' = mode === 'DPA' ? 'DPA' : 'Kaprodi';
        return {
          ...sub,
          status: 'Ditolak',
          alasanPenolakan: reason,
          logValidasi: [
            ...sub.logValidasi,
            {
              id: `log-${Date.now()}`,
              tahap,
              validatorNama: 'Dr. Hendra Wijaya, M.Kom.',
              keputusan: 'Ditolak',
              catatan: reason,
              waktu: timestamp,
            },
          ],
        };
      }),
    }));
    pushToast('Pengajuan ditolak dengan catatan perbaikan.', 'info');
  };

  const resubmitRejected = (submissionId: string) => {
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((sub) =>
        sub.id === submissionId
          ? {
              ...sub,
              status: 'Menunggu DPA',
              alasanPenolakan: undefined,
            }
          : sub
      ),
    }));
    pushToast('Pengajuan dikirim ulang untuk validasi DPA.');
  };

  const updateActivityInTree = (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    updater: (act: RubricActivity) => RubricActivity
  ) => {
    setState((prev) => ({
      ...prev,
      rubricUnsur: prev.rubricUnsur.map((u) => {
        if (u.id !== unsurId) return u;
        return {
          ...u,
          subUnsur: u.subUnsur.map((su) => {
            if (su.id !== subUnsurId) return su;
            return {
              ...su,
              kegiatan: su.kegiatan.map((act) => (act.id === activityId ? updater(act) : act)),
            };
          }),
        };
      }),
    }));
  };

  const addUnsur = (kode: string, nama: string) => {
    const newUnsur: RubricUnsur = {
      id: `u-${Date.now()}`,
      kode: kode.trim() || `U${state.rubricUnsur.length + 1}`,
      nama: nama.trim(),
      tahunAkademik: state.selectedAcademicYear,
      aktif: true,
      subUnsur: [
        {
          id: `sub-${Date.now()}`,
          nama: 'Sub Unsur Umum',
          aktif: true,
          kegiatan: [],
        },
      ],
    };
    setState((prev) => ({ ...prev, rubricUnsur: [...prev.rubricUnsur, newUnsur] }));
    pushToast(`Unsur "${newUnsur.kode}: ${newUnsur.nama}" berhasil ditambahkan.`);
  };

  const updateUnsurName = (unsurId: string, nama: string) => {
    setState((prev) => ({
      ...prev,
      rubricUnsur: prev.rubricUnsur.map((u) => (u.id === unsurId ? { ...u, nama } : u)),
    }));
    pushToast('Nama unsur berhasil diperbarui.');
  };

  const addSubUnsur = (unsurId: string, nama: string) => {
    setState((prev) => ({
      ...prev,
      rubricUnsur: prev.rubricUnsur.map((u) =>
        u.id === unsurId
          ? {
              ...u,
              subUnsur: [
                ...u.subUnsur,
                { id: `sub-${Date.now()}`, nama, aktif: true, kegiatan: [] },
              ],
            }
          : u
      ),
    }));
    pushToast(`Sub Unsur "${nama}" ditambahkan.`);
  };

  const updateSubUnsurName = (unsurId: string, subUnsurId: string, nama: string) => {
    setState((prev) => ({
      ...prev,
      rubricUnsur: prev.rubricUnsur.map((u) =>
        u.id === unsurId
          ? {
              ...u,
              subUnsur: u.subUnsur.map((su) => (su.id === subUnsurId ? { ...su, nama } : su)),
            }
          : u
      ),
    }));
    pushToast('Nama Sub Unsur diperbarui.');
  };

  const addActivity = (unsurId: string, subUnsurId: string, nama: string) => {
    const newAct: RubricActivity = {
      id: `keg-${Date.now()}`,
      nama,
      aktif: true,
      semesters: [1, 2, 3, 4, 5, 6, 7, 8],
      rubrik: [
        {
          id: `rub-${Date.now()}`,
          tingkat: 'Universitas',
          peran: 'Peserta',
          poin: 1.5,
          aktif: true,
          syaratDokumen: [
            { docId: 'doc-cert', nama: 'Sertifikat Kegiatan', wajib: true },
          ],
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      rubricUnsur: prev.rubricUnsur.map((u) =>
        u.id === unsurId
          ? {
              ...u,
              subUnsur: u.subUnsur.map((su) =>
                su.id === subUnsurId ? { ...su, kegiatan: [...su.kegiatan, newAct] } : su
              ),
            }
          : u
      ),
    }));
    pushToast(`Kegiatan "${nama}" ditambahkan.`);
  };

  const toggleActivityActive = (unsurId: string, subUnsurId: string, activityId: string) => {
    updateActivityInTree(unsurId, subUnsurId, activityId, (act) => ({
      ...act,
      aktif: !act.aktif,
    }));
  };

  const deleteActivity = (unsurId: string, subUnsurId: string, activityId: string) => {
    setState((prev) => ({
      ...prev,
      rubricUnsur: prev.rubricUnsur.map((u) =>
        u.id === unsurId
          ? {
              ...u,
              subUnsur: u.subUnsur.map((su) =>
                su.id === subUnsurId
                  ? { ...su, kegiatan: su.kegiatan.filter((a) => a.id !== activityId) }
                  : su
              ),
            }
          : u
      ),
    }));
    pushToast('Kegiatan dihapus dari sub unsur.', 'info');
  };

  const toggleActivitySemester = (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    semester: number
  ) => {
    updateActivityInTree(unsurId, subUnsurId, activityId, (act) => {
      const exists = act.semesters.includes(semester);
      const semesters = exists
        ? act.semesters.filter((s) => s !== semester)
        : [...act.semesters, semester].sort((a, b) => a - b);
      return { ...act, semesters };
    });
  };

  const addRubricRow = (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    row: Omit<RubricRow, 'id'>
  ) => {
    updateActivityInTree(unsurId, subUnsurId, activityId, (act) => ({
      ...act,
      rubrik: [...act.rubrik, { ...row, id: `rub-${Date.now()}` }],
    }));
    pushToast('Baris rubrik poin ditambahkan.');
  };

  const updateRubricRow = (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    rowId: string,
    updates: Partial<RubricRow>
  ) => {
    updateActivityInTree(unsurId, subUnsurId, activityId, (act) => ({
      ...act,
      rubrik: act.rubrik.map((r) => (r.id === rowId ? { ...r, ...updates } : r)),
    }));
  };

  const deleteRubricRow = (
    unsurId: string,
    subUnsurId: string,
    activityId: string,
    rowId: string
  ) => {
    updateActivityInTree(unsurId, subUnsurId, activityId, (act) => ({
      ...act,
      rubrik: act.rubrik.filter((r) => r.id !== rowId),
    }));
    pushToast('Baris rubrik dihapus.', 'info');
  };

  const copyFromPreviousYear = () => {
    pushToast(
      `Pedoman Tahun Akademik sebelumnya berhasil disalin ke ${state.selectedAcademicYear}.`
    );
  };

  const addDocumentType = (doc: Omit<MasterDocumentType, 'id'>) => {
    setState((prev) => ({
      ...prev,
      documentTypes: [...prev.documentTypes, { ...doc, id: `doc-${Date.now()}` }],
    }));
    pushToast(`Jenis dokumen "${doc.nama}" ditambahkan.`);
  };

  const updateAcademicYearMinPoints = (yearId: string, minPoinKKN: number) => {
    setState((prev) => ({
      ...prev,
      academicYears: prev.academicYears.map((y) =>
        y.id === yearId
          ? {
              ...y,
              minPoinKKN,
              label: `Tahun Akademik ${y.id} (Angkatan ${y.angkatan} — Min. ${minPoinKKN} Poin KKN)`,
            }
          : y
      ),
    }));
    pushToast(`Syarat minimal poin TA ${yearId} diperbarui.`);
  };

  const addUser = (user: Omit<UserAccount, 'id' | 'terakhirDiubah'>) => {
    const newUser: UserAccount = {
      ...user,
      id: `usr-${Date.now()}`,
      terakhirDiubah: formatNowTimestamp(),
    };
    setState((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
    pushToast(`Pengguna "${user.nama}" berhasil ditambahkan.`);
  };

  const updateUser = (userId: string, updates: Partial<UserAccount>) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, ...updates, terakhirDiubah: formatNowTimestamp() } : u
      ),
    }));
    pushToast('Data pengguna diperbarui.');
  };

  const toggleUserActive = (userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? { ...u, aktif: !u.aktif, terakhirDiubah: formatNowTimestamp() }
          : u
      ),
    }));
    pushToast('Status akun pengguna diperbarui.', 'info');
  };

  const saveUserRoles = (userId: string, roles: UserRoleAssignment[]) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, roles, terakhirDiubah: formatNowTimestamp() } : u
      ),
    }));
    pushToast('Penugasan multi-peran & cakupan prodi berhasil disimpan.');
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(DEFAULT_PERSISTED);
    pushToast('Data SIM-AKM dikembalikan ke kondisi awal.', 'info');
  };

  return (
    <SimAkmContext.Provider
      value={{
        ...state,
        activeScreen,
        setActiveScreen,
        persona,
        setPersona,
        studentSubRole,
        setStudentSubRole,
        validatorMode,
        setValidatorMode,
        switchPortal,
        setSelectedAcademicYear,
        toasts,
        pushToast,
        dismissToast,
        submitActivity,
        approveSubmission,
        rejectSubmission,
        resubmitRejected,
        addUnsur,
        updateUnsurName,
        addSubUnsur,
        updateSubUnsurName,
        addActivity,
        toggleActivityActive,
        deleteActivity,
        toggleActivitySemester,
        addRubricRow,
        updateRubricRow,
        deleteRubricRow,
        copyFromPreviousYear,
        addDocumentType,
        updateAcademicYearMinPoints,
        addUser,
        updateUser,
        toggleUserActive,
        saveUserRoles,
        markAllNotificationsRead,
        markNotificationRead,
        resetDemoData,
      }}
    >
      {children}
    </SimAkmContext.Provider>
  );
};

export function useSimAkm(): SimAkmContextValue {
  const ctx = useContext(SimAkmContext);
  if (!ctx) throw new Error('useSimAkm must be used inside SimAkmProvider');
  return ctx;
}
