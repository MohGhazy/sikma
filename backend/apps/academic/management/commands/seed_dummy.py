from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import User, Role, UserRole
from apps.academic.models import Fakultas, Prodi, TahunAkademik, Mahasiswa
from apps.rubric.models import (
    Semester, Unsur, SubUnsur, Kegiatan,
    KegiatanSemester, RubrikPoin, JenisDokumen, RubrikSyaratDokumen
)


class Command(BaseCommand):
    help = 'Mengisi data dummy realistis SIKMA (Fase 1 - Dummy-First Strategy)'

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING('=== Mulai Seeding Data Dummy SIKMA ==='))

        # 1. Pastikan Roles & Semester 1-8 tersedia
        role_map = {}
        for r_name in ['mahasiswa', 'dpa', 'admin_kemahasiswaan', 'kaprodi', 'admin_master']:
            role_obj, _ = Role.objects.get_or_create(nama_role=r_name)
            role_map[r_name] = role_obj

        semesters = {s.nomor_semester: s for s in Semester.objects.all()}
        if len(semesters) < 8:
            self.stdout.write(self.style.ERROR('Tabel semester belum terisi 1-8! Cek database.'))
            return

        # 2. Fakultas & 2 Program Studi
        fsh, _ = Fakultas.objects.get_or_create(
            kode_fakultas='FSH',
            defaults={'nama_fakultas': 'Fakultas Sosial dan Humaniora'}
        )
        prodi_ilkom, _ = Prodi.objects.get_or_create(
            kode_prodi='ILKOM',
            defaults={'fakultas': fsh, 'nama_prodi': 'Ilmu Komunikasi'}
        )
        prodi_hukum, _ = Prodi.objects.get_or_create(
            kode_prodi='HUKUM',
            defaults={'fakultas': fsh, 'nama_prodi': 'Hukum'}
        )

        # 3. 2 Tahun Akademik (Angkatan 2024 & 2025)
        ta_2024, _ = TahunAkademik.objects.get_or_create(
            tahun_angkatan=2024,
            defaults={
                'kode_tahun_akademik': '2024/2025',
                'minimal_poin_kkn': Decimal('24.00'),
                'nomor_sk_pedoman': 'SK-FSH/001/2024'
            }
        )
        ta_2025, _ = TahunAkademik.objects.get_or_create(
            tahun_angkatan=2025,
            defaults={
                'kode_tahun_akademik': '2025/2026',
                'minimal_poin_kkn': Decimal('48.00'),
                'nomor_sk_pedoman': 'SK-FSH/002/2025'
            }
        )

        # 4. 5 Akun User Dummy (Password default semua akun: sikma123)
        def get_or_create_user(username, nama_lengkap, raw_password='sikma123'):
            user, created = User.objects.get_or_create(
                username=username,
                defaults={'nama_lengkap': nama_lengkap, 'password': ''}
            )
            if created or not user.password:
                user.set_password(raw_password)
                user.save()
            return user

        u_mhs_a = get_or_create_user('25010001', 'Ahmad Fauzi (Mhs Ilkom 25)')
        u_mhs_b = get_or_create_user('24010002', 'Siti Aminah (Mhs Hukum 24)')
        u_dpa_a = get_or_create_user('07100101', 'Dr. Budi Santoso, M.I.Kom.')
        u_kaprodi_a = get_or_create_user('07100103', 'Dr. Ahmad Hidayat, M.I.Kom.')
        u_dosen_b = get_or_create_user('07100102', 'Dr. Rina Wijaya, S.H., M.H.')
        u_admin_kmh = get_or_create_user('admin_fsh', 'Staf Kemahasiswaan FSH')
        u_admin_master = get_or_create_user('admin_master', 'Administrator Master SIKMA')

        # 5. Assign Multi-Role & Scope Prodi (user_roles)
        UserRole.objects.get_or_create(user=u_mhs_a, role=role_map['mahasiswa'], prodi=prodi_ilkom)
        UserRole.objects.get_or_create(user=u_mhs_b, role=role_map['mahasiswa'], prodi=prodi_hukum)
        # Prodi ILKOM: DPA & Kaprodi terpisah
        UserRole.objects.get_or_create(user=u_dpa_a, role=role_map['dpa'], prodi=prodi_ilkom)
        UserRole.objects.get_or_create(user=u_kaprodi_a, role=role_map['kaprodi'], prodi=prodi_ilkom)
        # Prodi HUKUM: Dosen rangkap jabatan (DPA + Kaprodi)
        UserRole.objects.get_or_create(user=u_dosen_b, role=role_map['dpa'], prodi=prodi_hukum)
        UserRole.objects.get_or_create(user=u_dosen_b, role=role_map['kaprodi'], prodi=prodi_hukum)
        # Admin Kemahasiswaan (Validasi Tahap 2 lintas prodi)
        UserRole.objects.get_or_create(user=u_admin_kmh, role=role_map['admin_kemahasiswaan'], prodi=None)
        # Admin Master (Kelola Master Rubrik, Tahun Akademik, & Manajemen User)
        UserRole.objects.get_or_create(user=u_admin_master, role=role_map['admin_master'], prodi=None)

        # 6. Profil Mahasiswa
        Mahasiswa.objects.get_or_create(
            nim='25010001',
            defaults={
                'user': u_mhs_a,
                'prodi': prodi_ilkom,
                'tahun_akademik': ta_2025,
                'dpa_user': u_dpa_a
            }
        )
        Mahasiswa.objects.get_or_create(
            nim='24010002',
            defaults={
                'user': u_mhs_b,
                'prodi': prodi_hukum,
                'tahun_akademik': ta_2024,
                'dpa_user': u_dosen_b
            }
        )

        # 7. Master Jenis Dokumen Bukti
        dok_sertifikat, _ = JenisDokumen.objects.get_or_create(
            nama_dokumen='Sertifikat / Piagam', defaults={'tipe_input': 'file'}
        )
        dok_pamflet, _ = JenisDokumen.objects.get_or_create(
            nama_dokumen='Pamflet / Undangan Kegiatan', defaults={'tipe_input': 'file'}
        )
        dok_surat_tugas, _ = JenisDokumen.objects.get_or_create(
            nama_dokumen='Surat Tugas dari Fakultas', defaults={'tipe_input': 'file'}
        )
        dok_berita, _ = JenisDokumen.objects.get_or_create(
            nama_dokumen='Foto Dokumentasi / Link Berita', defaults={'tipe_input': 'file_atau_link'}
        )
        dok_sk_org, _ = JenisDokumen.objects.get_or_create(
            nama_dokumen='SK Kepengurusan Organisasi', defaults={'tipe_input': 'file'}
        )

        # 8. Sampel Master Rubrik Lampiran 1 (untuk kedua Tahun Akademik: 2024 & 2025)
        for ta in [ta_2024, ta_2025]:
            # Unsur 1: Penalaran & Keilmuan
            u1, _ = Unsur.objects.get_or_create(
                tahun_akademik=ta, kode_unsur='U1',
                defaults={'nama_unsur': 'Bidang Penalaran dan Keilmuan'}
            )
            su1_ilmiah, _ = SubUnsur.objects.get_or_create(
                unsur=u1, nama_sub_unsur='Kegiatan Ilmiah & Kompetisi'
            )

            # Kegiatan 1A: Lomba LKTI (Semester 1-8)
            k_lkti, _ = Kegiatan.objects.get_or_create(
                sub_unsur=su1_ilmiah,
                nama_kegiatan='Mengikuti Lomba Karya Tulis Ilmiah (LKTI)'
            )
            for s_num in range(1, 9):
                KegiatanSemester.objects.get_or_create(kegiatan=k_lkti, semester=semesters[s_num])

            r_lkti_lokal, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_lkti, tingkat='Lokal', peran_capaian='Peserta',
                defaults={'bobot_poin': Decimal('0.50')}
            )
            r_lkti_reg, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_lkti, tingkat='Regional', peran_capaian='Peserta',
                defaults={'bobot_poin': Decimal('1.50')}
            )
            r_lkti_nas, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_lkti, tingkat='Nasional', peran_capaian='Peserta',
                defaults={'bobot_poin': Decimal('3.00')}
            )

            # Syarat Dokumen LKTI Lokal (tanpa Surat Tugas)
            for dok in [dok_sertifikat, dok_pamflet, dok_berita]:
                RubrikSyaratDokumen.objects.get_or_create(
                    rubrik_poin=r_lkti_lokal, jenis_dokumen=dok, defaults={'is_wajib': True}
                )
            # Syarat Dokumen LKTI Regional & Nasional (wajib Surat Tugas Fakultas)
            for rub in [r_lkti_reg, r_lkti_nas]:
                for dok in [dok_sertifikat, dok_pamflet, dok_surat_tugas, dok_berita]:
                    RubrikSyaratDokumen.objects.get_or_create(
                        rubrik_poin=rub, jenis_dokumen=dok, defaults={'is_wajib': True}
                    )

            # Kegiatan 1B: Seminar Ilmiah (Semester 1-8)
            k_seminar, _ = Kegiatan.objects.get_or_create(
                sub_unsur=su1_ilmiah,
                nama_kegiatan='Mengikuti Seminar / Webinar Ilmiah'
            )
            for s_num in range(1, 9):
                KegiatanSemester.objects.get_or_create(kegiatan=k_seminar, semester=semesters[s_num])

            r_sem_lokal, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_seminar, tingkat='Lokal / Fakultas', peran_capaian='Peserta',
                defaults={'bobot_poin': Decimal('0.50')}
            )
            r_sem_nas, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_seminar, tingkat='Nasional', peran_capaian='Peserta',
                defaults={'bobot_poin': Decimal('1.00')}
            )
            for rub in [r_sem_lokal, r_sem_nas]:
                RubrikSyaratDokumen.objects.get_or_create(
                    rubrik_poin=rub, jenis_dokumen=dok_sertifikat, defaults={'is_wajib': True}
                )
                RubrikSyaratDokumen.objects.get_or_create(
                    rubrik_poin=rub, jenis_dokumen=dok_berita, defaults={'is_wajib': False}
                )

            # Unsur 2: Organisasi & Kepemimpinan
            u2, _ = Unsur.objects.get_or_create(
                tahun_akademik=ta, kode_unsur='U2',
                defaults={'nama_unsur': 'Bidang Organisasi dan Kepemimpinan'}
            )
            su2_org, _ = SubUnsur.objects.get_or_create(
                unsur=u2, nama_sub_unsur='Kepengurusan Organisasi Kemahasiswaan (Ormawa)'
            )

            # Kegiatan 2A: LDKM (Khusus Semester 1-2)
            k_ldkm, _ = Kegiatan.objects.get_or_create(
                sub_unsur=su2_org,
                nama_kegiatan='Latihan Dasar Kepemimpinan Mahasiswa (LDKM)'
            )
            for s_num in [1, 2]:
                KegiatanSemester.objects.get_or_create(kegiatan=k_ldkm, semester=semesters[s_num])

            r_ldkm, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_ldkm, tingkat='Fakultas / Universitas', peran_capaian='Peserta',
                defaults={'bobot_poin': Decimal('2.00')}
            )
            RubrikSyaratDokumen.objects.get_or_create(
                rubrik_poin=r_ldkm, jenis_dokumen=dok_sertifikat, defaults={'is_wajib': True}
            )

            # Kegiatan 2B: Pengurus BEM / HIMA (Semester 3-6)
            k_ormawa, _ = Kegiatan.objects.get_or_create(
                sub_unsur=su2_org,
                nama_kegiatan='Menjadi Pengurus Aktif BEM / HIMA'
            )
            for s_num in [3, 4, 5, 6]:
                KegiatanSemester.objects.get_or_create(kegiatan=k_ormawa, semester=semesters[s_num])

            r_ketua, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_ormawa, tingkat='Fakultas / Prodi', peran_capaian='Ketua / Pengurus Inti',
                defaults={'bobot_poin': Decimal('4.00')}
            )
            r_anggota, _ = RubrikPoin.objects.get_or_create(
                kegiatan=k_ormawa, tingkat='Fakultas / Prodi', peran_capaian='Anggota Divisi',
                defaults={'bobot_poin': Decimal('2.00')}
            )
            for rub in [r_ketua, r_anggota]:
                RubrikSyaratDokumen.objects.get_or_create(
                    rubrik_poin=rub, jenis_dokumen=dok_sk_org, defaults={'is_wajib': True}
                )

        self.stdout.write(self.style.SUCCESS('=== Seeding Data Dummy SIKMA BERHASIL! ==='))
        self.stdout.write('Daftar 7 Akun Uji (Password semua akun: sikma123):')
        self.stdout.write('  1. 25010001     -> Mahasiswa (Ilkom, Angkatan 2025, Target 48 poin, DPA: 07100101)')
        self.stdout.write('  2. 24010002     -> Mahasiswa (Hukum, Angkatan 2024, Target 24 poin, DPA: 07100102)')
        self.stdout.write('  3. 07100101     -> DPA Murni (Scope: Ilkom)')
        self.stdout.write('  4. 07100103     -> Kaprodi Murni (Scope: Ilkom)')
        self.stdout.write('  5. 07100102     -> DPA + Kaprodi (Scope: Hukum - Multi-Role)')
        self.stdout.write('  6. admin_fsh    -> Admin Kemahasiswaan (Validasi Tahap 2 lintas prodi)')
        self.stdout.write('  7. admin_master -> Admin Master (Kelola Rubrik, Tahun Akademik & User)')