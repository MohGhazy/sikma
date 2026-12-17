import React, { useEffect, useMemo, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ShellLayout } from './components/ShellLayout';
import { LoginScreen } from './screens/LoginScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { FormPengajuanScreen } from './screens/FormPengajuanScreen';
import { ManajemenPenggunaScreen } from './screens/ManajemenPenggunaScreen';
import { MasterRubrikScreen } from './screens/MasterRubrikScreen';
import { KatalogRubrikScreen } from './screens/KatalogRubrikScreen';
import {
  ProfilDpaScreen,
  RiwayatPengajuanScreen,
  RiwayatValidasiScreen,
} from './screens/SecondaryScreens';
import { ValidasiScreen } from './screens/ValidasiScreen';
import { SCREEN_PATHS } from './routes';
import { SimAkmProvider, useSimAkm } from './store/SimAkmContext';
import { AppScreen, PortalPersona } from './types/simakm';

const renderScreenElement = (screen: AppScreen): React.ReactElement => {
  switch (screen) {
    case 'dashboard':
      return <DashboardScreen />;
    case 'pengajuan':
      return <FormPengajuanScreen />;
    case 'riwayat':
      return <RiwayatPengajuanScreen />;
    case 'katalog':
      return <KatalogRubrikScreen />;
    case 'profil':
      return <ProfilDpaScreen />;
    case 'validasi':
      return <ValidasiScreen />;
    case 'riwayat-validasi':
      return <RiwayatValidasiScreen />;
    case 'rubrik':
      return <MasterRubrikScreen />;
    case 'pengguna':
      return <ManajemenPenggunaScreen />;
  }
};

const ScreenRouter: React.FC = () => {
  const { activeRole, hasPermission } = useAuth();
  const { setPersona } = useSimAkm();
  const navigate = useNavigate();
  const prevRoleRef = useRef<string | null>(null);

  const roleName = activeRole?.role_name || 'mahasiswa';

  const { allowedScreens, defaultScreen } = useMemo(() => {
    const allowed: AppScreen[] = [];

    if (hasPermission('dashboard.mahasiswa')) {
      allowed.push('dashboard', 'pengajuan', 'riwayat', 'profil');
    }
    if (hasPermission('validasi.view')) {
      allowed.push('validasi', 'riwayat-validasi');
    }
    if (hasPermission('rubrik.manage')) {
      allowed.push('rubrik');
    }
    if (hasPermission('users.manage')) {
      allowed.push('pengguna');
    }
    if (hasPermission('katalog.view')) {
      allowed.push('katalog');
    }

    const fallback: AppScreen = allowed[0] || 'dashboard';
    return { allowedScreens: allowed, defaultScreen: fallback };
  }, [activeRole]);

  // Arahkan ke halaman utama role baru HANYA saat user berpindah peran di Role Switcher
  useEffect(() => {
    const mappedPersona: PortalPersona =
      roleName === 'mahasiswa'
        ? 'mahasiswa'
        : roleName === 'admin_master'
        ? 'admin'
        : 'validator';

    setPersona(mappedPersona);

    if (prevRoleRef.current !== null && prevRoleRef.current !== roleName) {
      navigate(SCREEN_PATHS[defaultScreen], { replace: true });
    }
    prevRoleRef.current = roleName;
  }, [roleName, defaultScreen, navigate, setPersona]);

  const defaultPath = SCREEN_PATHS[defaultScreen];

  return (
    <Routes>
      {allowedScreens.map((screen) => (
        <Route
          key={screen}
          path={SCREEN_PATHS[screen]}
          element={renderScreenElement(screen)}
        />
      ))}
      <Route path="/login" element={<Navigate to={defaultPath} replace />} />
      <Route path="/" element={<Navigate to={defaultPath} replace />} />
      <Route path="*" element={<Navigate to={defaultPath} replace />} />
    </Routes>
  );
};

const AuthenticatedApp: React.FC = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <p className="font-label text-label-lg text-text-muted">Memuat sesi SIKMA...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <SimAkmProvider>
      <ShellLayout>
        <ScreenRouter />
      </ShellLayout>
    </SimAkmProvider>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </BrowserRouter>
  );
}