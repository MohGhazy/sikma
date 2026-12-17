import { AppScreen } from './types/simakm';

export const SCREEN_PATHS: Record<AppScreen, string> = {
  dashboard: '/dashboard',
  pengajuan: '/pengajuan',
  riwayat: '/riwayat',
  katalog: '/katalog',
  profil: '/profil',
  validasi: '/validasi',
  'riwayat-validasi': '/riwayat-validasi',
  rubrik: '/rubrik',
  pengguna: '/pengguna',
};

export const PATH_TO_SCREEN: Record<string, AppScreen> = Object.entries(
  SCREEN_PATHS
).reduce((acc, [screen, path]) => {
  acc[path] = screen as AppScreen;
  return acc;
}, {} as Record<string, AppScreen>);

export function getScreenFromPath(pathname: string): AppScreen | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PATH_TO_SCREEN[normalized] ?? null;
}