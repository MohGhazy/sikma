import React, { useEffect, useMemo } from 'react';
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
import { SimAkmProvider, useSimAkm } from './store/SimAkmContext';
import { AppScreen, PortalPersona } from './types/simakm';

const ScreenRouter: React.FC = () => {
  const { activeRole, hasPermission } = useAuth();
  const { activeScreen, setActiveScreen, switchPortal } = useSimAkm();

  const roleName = activeRole?.role_name || 'mahasiswa';

  // Tentukan daftar layar yang diizinkan berdasarkan permission role aktif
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

  // Sinkronkan persona & arahkan ke layar default saat role aktif berubah
  useEffect(() => {
    const mappedPersona: PortalPersona =
      roleName === 'mahasiswa'
        ? 'mahasiswa'
        : roleName === 'admin_master'
        ? 'admin'
        : 'validator';

    switchPortal(mappedPersona);
    setActiveScreen(defaultScreen);
  }, [roleName, defaultScreen]);

  const safeScreen: AppScreen = allowedScreens.includes(activeScreen)
    ? activeScreen
    : defaultScreen;

  switch (safeScreen) {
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
    default:
      return <DashboardScreen />;
  }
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
    return <LoginScreen />;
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
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  );
}