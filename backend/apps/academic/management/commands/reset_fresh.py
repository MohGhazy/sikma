import os
import shutil
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connection, transaction

from apps.accounts.models import User, Role, UserRole
from apps.academic.models import Fakultas, Prodi, TahunAkademik, Mahasiswa
from apps.rubric.models import (
    Semester, Unsur, SubUnsur, Kegiatan,
    KegiatanSemester, RubrikPoin, JenisDokumen, RubrikSyaratDokumen
)
from apps.submissions.models import PengajuanPoin, BuktiPengajuan, ValidasiLog


class Command(BaseCommand):
    help = 'Mereset seluruh data SIKMA ke kondisi bersih dan membuat akun admin_master (password: root).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--yes',
            action='store_true',
            help='Langsung eksekusi reset tanpa prompt konfirmasi.',
        )

    def handle(self, *args, **options):
        if not options['yes']:
            confirm = input(
                'PERINGATAN: Seluruh data pengajuan, rubrik, akademik, dan user akan DIHAPUS PERMANEN.\n'
                'Hanya tabel roles, semester (1-8), dan akun admin_master (password: root) yang disiapkan.\n'
                'Ketik "RESET" untuk melanjutkan: '
            )
            if confirm.strip() != 'RESET':
                self.stdout.write(self.style.WARNING('Proses reset dibatalkan.'))
                return

        self.stdout.write(self.style.MIGRATE_HEADING('=== Memulai Reset Bersih Database SIKMA ==='))

        # Urutan penghapusan dari tabel anak (child) ke tabel induk (parent)
        models_to_clear = [
            ValidasiLog,
            BuktiPengajuan,
            PengajuanPoin,
            RubrikSyaratDokumen,
            RubrikPoin,
            KegiatanSemester,
            Kegiatan,
            SubUnsur,
            Unsur,
            JenisDokumen,
            Mahasiswa,
            UserRole,
            User,
            Prodi,
            Fakultas,
            TahunAkademik,
        ]

        with transaction.atomic():
            for model in models_to_clear:
                deleted_count, _ = model.all_objects.all().delete()
                self.stdout.write(f'  - Mengosongkan {model._meta.db_table}: {deleted_count} baris dihapus')

            # Reset AUTO_INCREMENT ke 1 pada tabel yang dikosongkan
            with connection.cursor() as cursor:
                for model in models_to_clear:
                    table_name = model._meta.db_table
                    cursor.execute(f'ALTER TABLE `{table_name}` AUTO_INCREMENT = 1;')

            # 1. Pastikan 5 Role Atomik aktif
            role_map = {}
            for r_name in ['mahasiswa', 'dpa', 'admin_kemahasiswaan', 'kaprodi', 'admin_master']:
                role_obj, created = Role.all_objects.get_or_create(
                    nama_role=r_name,
                    defaults={'status': 'aktif', 'is_on_delete': False}
                )
                if not created:
                    role_obj.status = 'aktif'
                    role_obj.is_on_delete = False
                    role_obj.delete_at = None
                    role_obj.save()
                role_map[r_name] = role_obj

            # 2. Pastikan Semester 1-8 aktif
            for nomor in range(1, 9):
                jenis = 'ganjil' if nomor % 2 == 1 else 'genap'
                sem_obj, created = Semester.all_objects.get_or_create(
                    nomor_semester=nomor,
                    defaults={
                        'nama_semester': f'Semester {nomor}',
                        'jenis_semester': jenis,
                        'status': 'aktif',
                        'is_on_delete': False,
                    }
                )
                if not created:
                    sem_obj.nama_semester = f'Semester {nomor}'
                    sem_obj.jenis_semester = jenis
                    sem_obj.status = 'aktif'
                    sem_obj.is_on_delete = False
                    sem_obj.delete_at = None
                    sem_obj.save()

            # 3. Buat 1 Akun Tunggal: admin_master (password: root)
            admin_user = User(
                username='admin_master',
                nama_lengkap='Administrator Master SIKMA',
                password='',
            )
            admin_user.set_password('root')
            admin_user.save()

            UserRole.objects.create(
                user=admin_user,
                role=role_map['admin_master'],
                prodi=None,
            )

        # 4. Bersihkan file upload dummy di folder media/
        media_root = getattr(settings, 'MEDIA_ROOT', None)
        if media_root and os.path.isdir(media_root):
            for entry in os.listdir(media_root):
                entry_path = os.path.join(media_root, entry)
                try:
                    if os.path.isfile(entry_path) or os.path.islink(entry_path):
                        os.unlink(entry_path)
                    elif os.path.isdir(entry_path):
                        shutil.rmtree(entry_path)
                except OSError:
                    pass

        self.stdout.write(self.style.SUCCESS('\n=== RESET DATABASE SIKMA SELESAI! ==='))
        self.stdout.write('Akun aktif satu-satunya saat ini:')
        self.stdout.write('  • Username : admin_master')
        self.stdout.write('  • Password : root')
        self.stdout.write('  • Role     : Admin Master (Global)')