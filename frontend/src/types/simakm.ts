export type AppScreen =
  | 'dashboard'
  | 'pengajuan'
  | 'riwayat'
  | 'katalog'
  | 'profil'
  | 'validasi'
  | 'riwayat-validasi'
  | 'rubrik'
  | 'pengguna';

export type PortalPersona = 'mahasiswa' | 'validator' | 'admin';

export type StudentSubRole = 'Mahasiswa' | 'Pengurus BEM' | 'Asisten Lab';
export type ValidatorMode = 'Kaprodi' | 'DPA';

export type ValidationStatus =
  | 'Menunggu DPA'
  | 'Menunggu Admin'
  | 'Menunggu Kaprodi'
  | 'Disetujui'
  | 'Ditolak';

export type RoleName = 'Mahasiswa' | 'DPA' | 'Admin Kemahasiswaan' | 'Kaprodi';

export interface AcademicYearConfig {
  id: string;
  label: string;
  angkatan: string;
  minPoinKKN: number;
  status: 'Aktif' | 'Arsip';
}

export interface MasterDocumentType {
  id: string;
  nama: string;
  format: string;
  maxSizeMB: number;
  deskripsi: string;
  mendukungUrl: boolean;
}

export interface RubricDocRequirement {
  docId: string;
  nama: string;
  wajib: boolean;
  mendukungUrl?: boolean;
}

export interface RubricRow {
  id: string;
  tingkat: string;
  peran: string;
  poin: number;
  aktif: boolean;
  syaratDokumen: RubricDocRequirement[];
}

export interface RubricActivity {
  id: string;
  nama: string;
  aktif: boolean;
  semesters: number[];
  rubrik: RubricRow[];
}

export interface RubricSubUnsur {
  id: string;
  nama: string;
  aktif: boolean;
  kegiatan: RubricActivity[];
}

export interface RubricUnsur {
  id: string;
  kode: string;
  nama: string;
  tahunAkademik: string;
  aktif: boolean;
  subUnsur: RubricSubUnsur[];
}

export interface SubmissionEvidence {
  id: string;
  docId: string;
  label: string;
  type: 'pdf' | 'image' | 'url';
  fileName?: string;
  fileSize?: string;
  url?: string;
  previewTitle?: string;
  previewSubtitle?: string;
  previewBody?: string;
  previewMetaLeft?: string;
  previewMetaRight?: string;
}

export interface ValidationLogEntry {
  id: string;
  tahap: 'DPA' | 'Admin Kemahasiswaan' | 'Kaprodi';
  validatorNama: string;
  keputusan: 'Disetujui' | 'Ditolak';
  catatan: string;
  waktu: string;
}

export interface Submission {
  id: string;
  mahasiswaNama: string;
  mahasiswaNim: string;
  mahasiswaProdi: string;
  mahasiswaAngkatan: string;
  mahasiswaAvatar?: string;
  namaAcara: string;
  unsur: string;
  subUnsur: string;
  namaKegiatan: string;
  tingkat: string;
  peran: string;
  semester: number;
  tanggal: string;
  tanggalDisplay: string;
  tanggalAjuanDisplay: string;
  poin: number;
  status: ValidationStatus;
  alasanPenolakan?: string;
  bukti: SubmissionEvidence[];
  logValidasi: ValidationLogEntry[];
}

export interface UserRoleAssignment {
  id: string;
  role: RoleName;
  scopeProdi: string;
  aktif: boolean;
}

export interface UserAccount {
  id: string;
  nama: string;
  identifierLabel: 'NIM' | 'NIDN' | 'NIP';
  identifier: string;
  email: string;
  fakultas: string;
  prodiUtama: string;
  avatar?: string;
  aktif: boolean;
  terakhirDiubah: string;
  roles: UserRoleAssignment[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  targetScreen: AppScreen;
}
