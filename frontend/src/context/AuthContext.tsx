import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import api from '../services/api';

export interface UserRoleItem {
  user_role_id: number;
  role_name: 'mahasiswa' | 'dpa' | 'admin_kemahasiswaan' | 'kaprodi' | 'admin_master';
  prodi_id: number | null;
  kode_prodi: string | null;
  nama_prodi: string | null;
  permissions: string[];
}

export interface MahasiswaInfo {
  nim: string;
  prodi_id: number;
  kode_prodi: string;
  nama_prodi: string;
  fakultas: string;
  tahun_akademik_id: number;
  kode_tahun_akademik: string;
  tahun_angkatan: number;
  minimal_poin_kkn: number;
  dpa: {
    user_id: number;
    username: string;
    nama_lengkap: string;
  };
}

export interface UserProfile {
  user_id: number;
  username: string;
  nama_lengkap: string;
  status: string;
  roles: UserRoleItem[];
  mahasiswa_info: MahasiswaInfo | null;
}

export interface StudentMetrics {
  totalPoinSah: number;
  minimalPoinKkn: number;
  persentase: number;
  memenuhiSyarat: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  activeRole: UserRoleItem | null;
  studentMetrics: StudentMetrics;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  switchRole: (roleName: string) => void;
  hasPermission: (permissionCode: string) => boolean;
  refreshStudentMetrics: () => Promise<void>;
}

const DEFAULT_METRICS: StudentMetrics = {
  totalPoinSah: 0,
  minimalPoinKkn: 48,
  persentase: 0,
  memenuhiSyarat: false,
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRole] = useState<UserRoleItem | null>(null);
  const [studentMetrics, setStudentMetrics] = useState<StudentMetrics>(DEFAULT_METRICS);
  const [isLoading, setIsLoading] = useState(true);

  const fetchStudentMetrics = useCallback(async (profile: UserProfile | null) => {
    if (!profile?.mahasiswa_info) {
      setStudentMetrics(DEFAULT_METRICS);
      return;
    }

    const fallbackTarget = Number(profile.mahasiswa_info.minimal_poin_kkn) || 48;
    try {
      const [dashRes, pengajuanRes] = await Promise.all([
        api.get('/dashboard/mahasiswa/').catch(() => null),
        api.get<any[]>('/pengajuan/').catch(() => null),
      ]);

      const d = dashRes?.data;
      const rawPoin =
        d?.total_poin_sah ??
        d?.poin_sah ??
        d?.poin_disetujui ??
        d?.total_poin ??
        d?.total_poin_disetujui ??
        d?.summary?.total_poin_sah ??
        d?.summary?.poin_sah ??
        d?.summary?.poin_disetujui;

      let totalPoinSah = 0;
      if (rawPoin !== undefined && rawPoin !== null) {
        totalPoinSah = Number(rawPoin) || 0;
      } else if (Array.isArray(pengajuanRes?.data)) {
        totalPoinSah = pengajuanRes.data
          .filter((item) => item.status_validasi === 'disetujui')
          .reduce((acc, item) => acc + (Number(item.bobot_poin) || 0), 0);
      }

      const minimalPoinKkn = Number(
        d?.minimal_poin_kkn ??
          d?.target_poin ??
          d?.summary?.minimal_poin_kkn ??
          d?.summary?.minimal_poin ??
          fallbackTarget
      );

      const persentase =
        minimalPoinKkn > 0 ? Math.min(100, Math.round((totalPoinSah / minimalPoinKkn) * 100)) : 0;

      setStudentMetrics({
        totalPoinSah,
        minimalPoinKkn,
        persentase,
        memenuhiSyarat: totalPoinSah >= minimalPoinKkn,
      });
    } catch {
      setStudentMetrics({
        totalPoinSah: 0,
        minimalPoinKkn: fallbackTarget,
        persentase: 0,
        memenuhiSyarat: false,
      });
    }
  }, []);

  const applyInitialRole = (profile: UserProfile) => {
    const savedRole = localStorage.getItem('sikma_active_role');
    const matched = profile.roles.find((r) => r.role_name === savedRole);
    const chosen = matched || profile.roles[0] || null;

    setActiveRole(chosen);
    if (chosen) {
      localStorage.setItem('sikma_active_role', chosen.role_name);
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('sikma_access_token');
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await api.get<UserProfile>('/auth/me/');
        setUser(res.data);
        applyInitialRole(res.data);
        await fetchStudentMetrics(res.data);
      } catch {
        localStorage.removeItem('sikma_access_token');
        localStorage.removeItem('sikma_refresh_token');
        localStorage.removeItem('sikma_active_role');
        setUser(null);
        setActiveRole(null);
        setStudentMetrics(DEFAULT_METRICS);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [fetchStudentMetrics]);

  const login = async (username: string, password: string) => {
    const res = await api.post('/auth/login/', { username, password });
    const { access, refresh, user: profile } = res.data;

    localStorage.setItem('sikma_access_token', access);
    localStorage.removeItem('sikma_active_role');
    localStorage.setItem('sikma_refresh_token', refresh);
    setUser(profile);
    applyInitialRole(profile);
    await fetchStudentMetrics(profile);
  };

  const logout = () => {
    localStorage.removeItem('sikma_access_token');
    localStorage.removeItem('sikma_refresh_token');
    localStorage.removeItem('sikma_active_role');
    setUser(null);
    setActiveRole(null);
    setStudentMetrics(DEFAULT_METRICS);
  };

  const switchRole = (roleName: string) => {
    if (!user) return;
    const found = user.roles.find((r) => r.role_name === roleName);
    if (found) {
      setActiveRole(found);
      localStorage.setItem('sikma_active_role', found.role_name);
    }
  };

  const hasPermission = (permissionCode: string) => {
    return activeRole?.permissions?.includes(permissionCode) ?? false;
  };

  const refreshStudentMetrics = useCallback(async () => {
    await fetchStudentMetrics(user);
  }, [fetchStudentMetrics, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        activeRole,
        studentMetrics,
        isLoading,
        login,
        logout,
        switchRole,
        hasPermission,
        refreshStudentMetrics,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>');
  return ctx;
};