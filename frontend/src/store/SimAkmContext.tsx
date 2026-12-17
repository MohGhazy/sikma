import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getScreenFromPath, SCREEN_PATHS } from '../routes';
import {
  AcademicYearConfig,
  AppNotification,
  AppScreen,
  MasterDocumentType,
  PortalPersona,
  RubricRow,
  RubricUnsur,
  StudentSubRole,
  Submission,
  UserAccount,
  UserRoleAssignment,
  ValidatorMode,
} from '../types/simakm';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface SimAkmContextValue {
  academicYears: AcademicYearConfig[];
  selectedAcademicYear: string;
  documentTypes: MasterDocumentType[];
  rubricUnsur: RubricUnsur[];
  submissions: Submission[];
  users: UserAccount[];
  notifications: AppNotification[];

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

  // Legacy signatures (no-op, seluruh operasi data melalui REST API Django)
  submitActivity: (payload: any) => void;
  approveSubmission: (submissionId: string, mode: ValidatorMode, note?: string) => void;
  rejectSubmission: (submissionId: string, mode: ValidatorMode, reason: string) => void;
  resubmitRejected: (submissionId: string) => void;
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
  addUser: (user: Omit<UserAccount, 'id' | 'terakhirDiubah'>) => void;
  updateUser: (userId: string, updates: Partial<UserAccount>) => void;
  toggleUserActive: (userId: string) => void;
  saveUserRoles: (userId: string, roles: UserRoleAssignment[]) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  resetDemoData: () => void;
}

const LEGACY_MOCK_STORAGE_KEY = 'simakm_app_state_v1';

const SimAkmContext = createContext<SimAkmContextValue | null>(null);

export const SimAkmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const activeScreen: AppScreen = getScreenFromPath(location.pathname) ?? 'dashboard';

  const [persona, setPersona] = useState<PortalPersona>('mahasiswa');
  const [studentSubRole, setStudentSubRole] = useState<StudentSubRole>('Mahasiswa');
  const [validatorMode, setValidatorMode] = useState<ValidatorMode>('Kaprodi');
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Bersihkan sisa cache mock data lama di localStorage jika masih ada
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_MOCK_STORAGE_KEY);
    } catch {
      // Abaikan jika storage diblokir
    }
  }, []);

  // Jaga keselarasan persona saat navigasi lewat URL / Back / Forward
  useEffect(() => {
    if (activeScreen === 'validasi' || activeScreen === 'riwayat-validasi') {
      setPersona('validator');
    } else if (activeScreen === 'rubrik' || activeScreen === 'pengguna') {
      setPersona('admin');
    } else if (activeScreen !== 'katalog') {
      setPersona('mahasiswa');
    }
  }, [activeScreen]);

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

  const setActiveScreen = useCallback(
    (screen: AppScreen) => {
      const targetPath = SCREEN_PATHS[screen] || '/dashboard';
      if (location.pathname !== targetPath) {
        navigate(targetPath);
      }
      if (screen === 'validasi' || screen === 'riwayat-validasi') {
        setPersona('validator');
      } else if (screen === 'rubrik' || screen === 'pengguna') {
        setPersona('admin');
      } else if (screen !== 'katalog') {
        setPersona('mahasiswa');
      }
    },
    [location.pathname, navigate]
  );

  const switchPortal = useCallback(
    (nextPersona: PortalPersona, targetScreen?: AppScreen) => {
      setPersona(nextPersona);
      if (targetScreen) {
        navigate(SCREEN_PATHS[targetScreen] || '/dashboard');
        return;
      }
      if (nextPersona === 'mahasiswa') navigate('/dashboard');
      else if (nextPersona === 'validator') navigate('/validasi');
      else navigate('/rubrik');
    },
    [navigate]
  );

  const noop = () => {};

  return (
    <SimAkmContext.Provider
      value={{
        academicYears: [],
        selectedAcademicYear,
        documentTypes: [],
        rubricUnsur: [],
        submissions: [],
        users: [],
        notifications: [],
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
        submitActivity: noop,
        approveSubmission: noop,
        rejectSubmission: noop,
        resubmitRejected: noop,
        addUnsur: noop,
        updateUnsurName: noop,
        addSubUnsur: noop,
        updateSubUnsurName: noop,
        addActivity: noop,
        toggleActivityActive: noop,
        deleteActivity: noop,
        toggleActivitySemester: noop,
        addRubricRow: noop,
        updateRubricRow: noop,
        deleteRubricRow: noop,
        copyFromPreviousYear: noop,
        addDocumentType: noop,
        updateAcademicYearMinPoints: noop,
        addUser: noop,
        updateUser: noop,
        toggleUserActive: noop,
        saveUserRoles: noop,
        markAllNotificationsRead: noop,
        markNotificationRead: noop,
        resetDemoData: noop,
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