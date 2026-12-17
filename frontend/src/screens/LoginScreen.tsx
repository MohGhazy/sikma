
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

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
        'Gagal masuk. Periksa kembali Username/NIM/NIDN dan kata sandi Anda.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#071B3A] via-[#103F78] to-[#1766AE] text-white">

      {/* Background Decoration */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-72 -left-40 w-[700px] h-[700px] rounded-full bg-blue-400/10 blur-[120px]" />

        <div className="absolute -bottom-80 right-[-10%] w-[700px] h-[700px] rounded-full bg-cyan-300/10 blur-[130px]" />

        <div className="absolute top-[15%] right-[25%] w-[500px] h-[500px] rounded-full border border-white/[0.06]" />

        <div className="absolute top-[20%] right-[28%] w-[400px] h-[400px] rounded-full border border-white/[0.05]" />

        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)',
            backgroundSize: '55px 55px',
          }}
        />
      </div>

      {/* Main Layout */}
      <div className="relative z-10 min-h-screen max-w-[1600px] mx-auto flex flex-col px-6 sm:px-10 lg:px-16 xl:px-24">

        {/* Header */}
        <header className="flex items-center justify-between py-7 lg:py-9">

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/10 border border-white/15">
              <span className="material-symbols-outlined text-2xl text-white" aria-hidden="true">
                school
              </span>
            </div>

            <div>
              <h1 className="font-bold text-lg tracking-[0.12em]">
                SIKMA
              </h1>
              <p className="text-[10px] sm:text-xs text-blue-100/60 tracking-[0.15em]">
                SISTEM INFORMASI KREDIT POIN MAHASISWA
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-blue-100/70">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Universitas Nurul Jadid
          </div>

        </header>

        {/* Main Content */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] items-center gap-14 lg:gap-20 py-12 lg:py-16">

          {/* Left Section - Branding */}
          <section className="max-w-2xl">

            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-px bg-cyan-300" />

              <span className="text-xs sm:text-sm tracking-[0.2em] font-medium text-cyan-200 uppercase">
                Welcome to SIKMA Portal
              </span>
            </div>

            <h2 className="text-4xl sm:text-5xl xl:text-[68px] font-semibold leading-[1.12] tracking-tight">
              Your Journey.
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-blue-100 to-white">
                Your Achievement.
              </span>
            </h2>

            <p className="mt-8 max-w-xl text-sm sm:text-base leading-8 text-blue-100/75">
              Satu platform untuk mengelola perjalanan akademik,
              memantau aktivitas kemahasiswaan, dan mencatat
              setiap pencapaian dalam pengembangan potensi diri.
            </p>

            <div className="mt-12 flex flex-wrap gap-x-10 gap-y-6">

              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-2xl text-cyan-200">
                  auto_stories
                </span>

                <div>
                  <p className="text-sm font-semibold text-white">
                    Academic Activities
                  </p>
                  <p className="text-xs text-blue-100/50 mt-1">
                    Kelola aktivitas akademik
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-2xl text-cyan-200">
                  workspace_premium
                </span>

                <div>
                  <p className="text-sm font-semibold text-white">
                    Student Achievement
                  </p>
                  <p className="text-xs text-blue-100/50 mt-1">
                    Catat setiap pencapaian
                  </p>
                </div>
              </div>

            </div>

            {/* Supporting Text */}
            <div className="hidden sm:flex items-end gap-5 mt-16 opacity-70">
              <div className="w-1 h-16 bg-gradient-to-b from-cyan-200 to-transparent" />

              <div>
                <p className="text-[11px] tracking-[0.2em] text-cyan-200 uppercase">
                  Beyond the Classroom
                </p>

                <p className="text-sm text-blue-100/60 mt-2">
                  Every activity is a step towards your future.
                </p>
              </div>
            </div>

          </section>

          {/* Right Section - Login */}
          <section className="w-full max-w-[440px] lg:ml-auto">

            {/* Login Heading */}
            <div className="mb-9">

              <p className="text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase mb-4">
                Member Access
              </p>

              <h3 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                Selamat Datang
              </h3>

              <p className="mt-3 text-sm text-blue-100/65 leading-6">
                Masuk menggunakan akun akademik Anda
                untuk mengakses portal SIKMA.
              </p>

            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-6">

              {/* Error Message */}
              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-start gap-3 p-4 rounded-lg bg-red-400/10 border border-red-300/30 text-red-100"
                >
                  <span className="material-symbols-outlined text-xl shrink-0" aria-hidden="true">
                    error
                  </span>

                  <p className="text-sm leading-6">
                    {error}
                  </p>
                </div>
              )}

              {/* Username */}
              <div className="flex flex-col gap-3">

                <label
                  htmlFor="username"
                  className="text-sm font-medium text-blue-50"
                >
                  Username / NIM / NIDN
                </label>

                <div className="relative group">

                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-blue-200/50 group-focus-within:text-cyan-200 transition-colors">
                    person
                  </span>

                  <input
                    id="username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username Anda"
                    className="w-full h-[56px] pl-12 pr-4 rounded-lg bg-[#071B3A]/30 border border-white/20 text-white text-sm placeholder:text-blue-100/35 outline-none transition-all duration-200 hover:border-white/40 focus:border-cyan-300 focus:bg-[#071B3A]/45 focus:ring-2 focus:ring-cyan-300/15"
                  />

                </div>

              </div>

              {/* Password */}
              <div className="flex flex-col gap-3">

                <label
                  htmlFor="password"
                  className="text-sm font-medium text-blue-50"
                >
                  Kata Sandi
                </label>

                <div className="relative group">

                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-blue-200/50 group-focus-within:text-cyan-200 transition-colors">
                    lock
                  </span>

                  <input
                    id="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-[56px] pl-12 pr-4 rounded-lg bg-[#071B3A]/30 border border-white/20 text-white text-sm placeholder:text-blue-100/35 outline-none transition-all duration-200 hover:border-white/40 focus:border-cyan-300 focus:bg-[#071B3A]/45 focus:ring-2 focus:ring-cyan-300/15"
                  />

                </div>

              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="group relative w-full h-[56px] mt-2 rounded-lg overflow-hidden bg-gradient-to-r from-[#36B6E9] via-[#2699DC] to-[#1676C4] hover:from-[#50C5F0] hover:via-[#39A9E8] hover:to-[#2588D6] text-white font-semibold text-sm tracking-wide transition-all duration-300 shadow-lg shadow-blue-950/20 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span className="relative z-10 flex items-center justify-center gap-3">

                  {submitting ? (
                    <>
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Memverifikasi...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-lg" aria-hidden="true">
                        login
                      </span>

                      Masuk ke Portal

                      <span className="material-symbols-outlined text-lg transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">
                        arrow_forward
                      </span>
                    </>
                  )}

                </span>
              </button>

            </form>

            {/* Security Information */}
            <div className="mt-9 flex items-start gap-3">

              <span className="material-symbols-outlined text-lg text-cyan-200/70">
                verified_user
              </span>

              <p className="text-xs leading-6 text-blue-100/55">
                Pastikan Anda menggunakan akun resmi.
                Jaga kerahasiaan username dan kata sandi
                untuk keamanan akses akademik Anda.
              </p>

            </div>

          </section>

        </div>

        <footer className="relative border-t border-white/10 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">

          <p className="text-xs text-blue-100/50">
            © {new Date().getFullYear()} SIKMA Developer. All rights reserved.
          </p>

          <p className="text-xs text-blue-100/50">
            Sistem Informasi Kredit Poin Mahasiswa
          </p>

        </footer>

      </div>
    </main>
  );
};
