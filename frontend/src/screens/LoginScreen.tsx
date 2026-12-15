import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const QUICK_ACCOUNTS = [
  { label: 'Mhs Ilkom (25010001)', user: '25010001' },
  { label: 'Mhs Hukum (24010002)', user: '24010002' },
  { label: 'DPA Ilkom (07100101)', user: '07100101' },
  { label: 'Kaprodi Ilkom (07100103)', user: '07100103' },
  { label: 'DPA+Kaprodi Hukum (07100102)', user: '07100102' },
  { label: 'Admin Kemahasiswaan (admin_fsh)', user: 'admin_fsh' },
  { label: 'Admin Master (admin_master)', user: 'admin_master' },
];

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login(username.trim(), password);
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        'Gagal masuk. Periksa kembali NIM/NIDN dan kata sandi Anda.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (demoUser: string) => {
    setUsername(demoUser);
    setPassword('sikma123');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-gutter-xl">
      <div className="w-full max-w-md rounded-2xl bg-surface-card border border-outline shadow-sm overflow-hidden">
        {/* Header Brand */}
        <div className="bg-primary text-on-primary p-gutter-xl flex items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-xl bg-accent text-on-accent flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              school
            </span>
          </div>
          <div>
            <h1 className="font-headline text-headline-sm tracking-tight">SIKMA / SIM-AKM</h1>
            <p className="font-body text-body-sm text-primary-container">
              Sistem Informasi Kredit Poin Mahasiswa
            </p>
          </div>
        </div>

        {/* Form Login */}
        <form onSubmit={handleSubmit} className="p-gutter-xl flex flex-col gap-gutter-lg">
          <div>
            <h2 className="font-headline text-title-lg text-on-surface">Masuk ke Portal</h2>
            <p className="font-body text-body-sm text-text-muted mt-1">
              Gunakan NIM (Mahasiswa), NIDN (Dosen/DPA/Kaprodi), atau Username Admin.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-error-container border border-error text-on-error-container p-gutter-md flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span className="font-label text-label-md">{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="username" className="font-label text-label-md text-on-surface">
              Username (NIM / NIDN)
            </label>
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: 25010001 atau 07100102"
              className="w-full px-gutter-md py-gutter-md rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="password" className="font-label text-label-md text-on-surface">
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="w-full px-gutter-md py-gutter-md rounded-DEFAULT border border-outline bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-gutter-md px-gutter-lg rounded-DEFAULT bg-accent text-on-accent font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity flex items-center justify-center gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              login
            </span>
            <span>{submitting ? 'Memverifikasi...' : 'Masuk'}</span>
          </button>

          {/* Info Akun Uji (5 Role Atomik — klik untuk isi otomatis) */}
          <div className="pt-gutter-md border-t border-outline flex flex-col gap-gutter-xs">
            <p className="font-label text-label-sm uppercase text-text-muted">
              Akun Uji Lokal (sandi: sikma123 — klik untuk isi)
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {QUICK_ACCOUNTS.map((acc) => (
                <button
                  key={acc.user}
                  type="button"
                  onClick={() => fillDemoAccount(acc.user)}
                  className="px-2 py-1 rounded-DEFAULT border border-outline bg-surface hover:bg-primary-container hover:border-accent font-mono text-mono-sm text-on-surface transition-colors"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};