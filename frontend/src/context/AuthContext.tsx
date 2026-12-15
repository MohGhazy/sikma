import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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

interface AuthContextType {
  user: UserProfile | null;
  activeRole: UserRoleItem | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  switchRole: (roleName: string) => void;
  hasPermission: (permissionCode: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRole] = useState<UserRoleItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
      } catch {
        localStorage.removeItem('sikma_access_token');
        localStorage.removeItem('sikma_refresh_token');
        localStorage.removeItem('sikma_active_role');
        setUser(null);
        setActiveRole(null);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = async (username: string, password: string) => {
    const res = await api.post('/auth/login/', { username, password });
    const { access, refresh, user: profile } = res.data;

    localStorage.setItem('sikma_access_token', access);
    localStorage.removeItem('sikma_active_role');
    localStorage.setItem('sikma_refresh_token', refresh);
    setUser(profile);
    applyInitialRole(profile);
  };

  const logout = () => {
    localStorage.removeItem('sikma_access_token');
    localStorage.removeItem('sikma_refresh_token');
    localStorage.removeItem('sikma_active_role');
    setUser(null);
    setActiveRole(null);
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

  return (
    <AuthContext.Provider
      value={{ user, activeRole, isLoading, login, logout, switchRole, hasPermission }}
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