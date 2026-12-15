import os
import uuid
from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from apps.accounts.permissions import IsMahasiswa, IsVerifikator, user_has_role
from apps.accounts.scoping import scope_pengajuan_queryset
from apps.academic.models import Mahasiswa
from apps.rubric.models import Semester, RubrikPoin, RubrikSyaratDokumen
from apps.submissions.models import PengajuanPoin, BuktiPengajuan, ValidasiLog
from apps.submissions.serializers import PengajuanPoinSerializer

ALLOWED_EXTENSIONS = {'.pdf', '.jpg', '.jpeg', '.png'}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB


def save_uploaded_file_uuid(uploaded_file):
    """Validasi ekstensi & ukuran file, lalu simpan dengan nama UUID acak di media/bukti/."""
    ext = os.path.splitext(uploaded_file.name)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Format file '{ext}' tidak diizinkan. Gunakan PDF, JPG, atau PNG.")
    if uploaded_file.size > MAX_FILE_SIZE:
        raise ValueError("Ukuran file melebihi batas maksimal 5 MB.")

    rel_dir = 'bukti'
    abs_dir = os.path.join(settings.MEDIA_ROOT, rel_dir)
    os.makedirs(abs_dir, exist_ok=True)

    filename = f"{uuid.uuid4().hex}{ext}"
    abs_path = os.path.join(abs_dir, filename)

    with open(abs_path, 'wb+') as dest:
        for chunk in uploaded_file.chunks():
            dest.write(chunk)

    return f"{rel_dir}/{filename}"


class PengajuanListCreateView(APIView):
    """
    GET  /api/pengajuan/?active_role=...&status=...&semester=...
    POST /api/pengajuan/ (MultiPart: data form + bukti_file_<syarat_id> / bukti_link_<syarat_id>)
    """
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        active_role = request.query_params.get('active_role') or request.headers.get('X-Active-Role')
        base_qs = PengajuanPoin.objects.select_related(
            'mahasiswa__user', 'mahasiswa__prodi', 'mahasiswa__tahun_akademik',
            'semester', 'rubrik_poin__kegiatan__sub_unsur__unsur'
        ).prefetch_related(
            'bukti_list__rubrik_syarat_dokumen__jenis_dokumen',
            'validasi_logs__validator_user'
        ).filter(is_on_delete=False)

        qs = scope_pengajuan_queryset(base_qs, request.user, active_role=active_role)

        # Filter opsional
        status_param = request.query_params.get('status')
        semester_param = request.query_params.get('semester')
        if status_param:
            qs = qs.filter(status_validasi=status_param)
        if semester_param:
            qs = qs.filter(semester__nomor_semester=semester_param)

        serializer = PengajuanPoinSerializer(qs, many=True, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        if not user_has_role(request.user, 'mahasiswa'):
            return Response(
                {'detail': 'Hanya mahasiswa yang dapat membuat pengajuan poin.'},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            mhs = Mahasiswa.objects.get(user=request.user, status='aktif')
        except Mahasiswa.DoesNotExist:
            return Response({'detail': 'Profil mahasiswa tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        rubrik_poin_id = request.data.get('rubrik_poin_id')
        semester_id = request.data.get('semester_id')
        nama_acara = (request.data.get('nama_acara') or '').strip()
        tanggal_kegiatan = request.data.get('tanggal_kegiatan')

        if not all([rubrik_poin_id, semester_id, nama_acara, tanggal_kegiatan]):
            return Response(
                {'detail': 'Field rubrik_poin_id, semester_id, nama_acara, dan tanggal_kegiatan wajib diisi.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            rubrik = RubrikPoin.objects.get(rubrik_poin_id=rubrik_poin_id, status='aktif', is_on_delete=False)
            semester = Semester.objects.get(semester_id=semester_id, status='aktif', is_on_delete=False)
        except (RubrikPoin.DoesNotExist, Semester.DoesNotExist):
            return Response({'detail': 'Rubrik poin atau semester tidak valid.'}, status=status.HTTP_400_BAD_REQUEST)

        # Ambil seluruh syarat dokumen untuk rubrik ini
        syarat_list = RubrikSyaratDokumen.objects.select_related('jenis_dokumen').filter(
            rubrik_poin=rubrik, status='aktif', is_on_delete=False
        )

        # Validasi kelengkapan dokumen wajib & kumpulkan file/link
        bukti_to_save = []
        for syarat in syarat_list:
            sid = syarat.rubrik_syarat_dokumen_id
            f_obj = request.FILES.get(f'bukti_file_{sid}')
            url_val = (request.data.get(f'bukti_link_{sid}') or '').strip()

            if syarat.is_wajib and not f_obj and not url_val:
                return Response(
                    {'detail': f"Dokumen wajib '{syarat.jenis_dokumen.nama_dokumen}' belum diunggah/diisi."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if f_obj or url_val:
                saved_path = None
                if f_obj:
                    try:
                        saved_path = save_uploaded_file_uuid(f_obj)
                    except ValueError as e:
                        return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
                bukti_to_save.append((syarat, saved_path, url_val or None))

        with transaction.atomic():
            pengajuan = PengajuanPoin.objects.create(
                mahasiswa=mhs,
                rubrik_poin=rubrik,
                semester=semester,
                nama_acara=nama_acara,
                tanggal_kegiatan=tanggal_kegiatan,
                status_validasi='menunggu_dpa'
            )
            for syarat, file_path, url_link in bukti_to_save:
                BuktiPengajuan.objects.create(
                    pengajuan_poin=pengajuan,
                    rubrik_syarat_dokumen=syarat,
                    file_path=file_path,
                    url_link=url_link
                )

        serializer = PengajuanPoinSerializer(pengajuan, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)

class PengajuanResubmitView(APIView):
    """
    POST /api/pengajuan/<int:pk>/resubmit/
    Memperbarui & mengajukan ulang pengajuan berstatus 'ditolak' kembali ke 'menunggu_dpa'.
    Mendukung penggantian file/link bukti baru maupun mempertahankan bukti lama yang sudah valid.
    """
    permission_classes = [IsAuthenticated, IsMahasiswa]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, pk):
        try:
            mhs = Mahasiswa.objects.get(user=request.user, status='aktif')
        except Mahasiswa.DoesNotExist:
            return Response({'detail': 'Profil mahasiswa tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            pengajuan = PengajuanPoin.objects.get(
                pengajuan_poin_id=pk, mahasiswa=mhs, is_on_delete=False
            )
        except PengajuanPoin.DoesNotExist:
            return Response({'detail': 'Pengajuan tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if pengajuan.status_validasi != 'ditolak':
            return Response(
                {'detail': 'Hanya pengajuan yang berstatus ditolak yang dapat diajukan ulang.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        nama_acara = (request.data.get('nama_acara') or pengajuan.nama_acara).strip()
        tanggal_kegiatan = request.data.get('tanggal_kegiatan') or pengajuan.tanggal_kegiatan
        rubrik_poin_id = request.data.get('rubrik_poin_id') or pengajuan.rubrik_poin_id
        semester_id = request.data.get('semester_id') or pengajuan.semester_id

        try:
            rubrik = RubrikPoin.objects.get(rubrik_poin_id=rubrik_poin_id, status='aktif', is_on_delete=False)
            semester = Semester.objects.get(semester_id=semester_id, status='aktif', is_on_delete=False)
        except (RubrikPoin.DoesNotExist, Semester.DoesNotExist):
            return Response({'detail': 'Rubrik poin atau semester tidak valid.'}, status=status.HTTP_400_BAD_REQUEST)

        syarat_list = RubrikSyaratDokumen.objects.select_related('jenis_dokumen').filter(
            rubrik_poin=rubrik, status='aktif', is_on_delete=False
        )
        existing_bukti_map = {
            b.rubrik_syarat_dokumen_id: b
            for b in BuktiPengajuan.objects.filter(pengajuan_poin=pengajuan, is_on_delete=False)
        }

        updates_to_apply = []
        for syarat in syarat_list:
            sid = syarat.rubrik_syarat_dokumen_id
            f_obj = request.FILES.get(f'bukti_file_{sid}')
            url_val = (request.data.get(f'bukti_link_{sid}') or '').strip()
            existing_b = existing_bukti_map.get(sid)

            has_existing = bool(existing_b and (existing_b.file_path or existing_b.url_link))
            if syarat.is_wajib and not f_obj and not url_val and not has_existing:
                return Response(
                    {'detail': f"Dokumen wajib '{syarat.jenis_dokumen.nama_dokumen}' belum dilengkapi."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if f_obj or url_val:
                saved_path = None
                if f_obj:
                    try:
                        saved_path = save_uploaded_file_uuid(f_obj)
                    except ValueError as e:
                        return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
                updates_to_apply.append((syarat, saved_path, url_val or None))

        with transaction.atomic():
            pengajuan.nama_acara = nama_acara
            pengajuan.tanggal_kegiatan = tanggal_kegiatan
            pengajuan.rubrik_poin = rubrik
            pengajuan.semester = semester
            pengajuan.status_validasi = 'menunggu_dpa'
            pengajuan.save()

            for syarat, file_path, url_link in updates_to_apply:
                existing_b = existing_bukti_map.get(syarat.rubrik_syarat_dokumen_id)
                if existing_b:
                    if file_path:
                        existing_b.file_path = file_path
                        existing_b.url_link = None
                    elif url_link:
                        existing_b.url_link = url_link
                        existing_b.file_path = None
                    existing_b.save()
                else:
                    BuktiPengajuan.objects.create(
                        pengajuan_poin=pengajuan,
                        rubrik_syarat_dokumen=syarat,
                        file_path=file_path,
                        url_link=url_link
                    )

        serializer = PengajuanPoinSerializer(pengajuan, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

class PengajuanValidasiView(APIView):
    """
    POST /api/pengajuan/{id}/validasi/
    Body: { "hasil_validasi": "disetujui" | "ditolak", "alasan_penolakan": "...", "active_role": "dpa" | "admin_kemahasiswaan" | "kaprodi" }
    """
    permission_classes = [IsAuthenticated, IsVerifikator]

    TRANSITION_MAP = {
        'dpa': ('menunggu_dpa', 'menunggu_admin'),
        'admin_kemahasiswaan': ('menunggu_admin', 'menunggu_kaprodi'),
        'kaprodi': ('menunggu_kaprodi', 'disetujui'),
    }

    def post(self, request, pk):
        hasil = request.data.get('hasil_validasi')
        alasan = (request.data.get('alasan_penolakan') or '').strip()
        active_role = request.data.get('active_role') or request.headers.get('X-Active-Role')

        if hasil not in ('disetujui', 'ditolak'):
            return Response(
                {'detail': "hasil_validasi harus 'disetujui' atau 'ditolak'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if hasil == 'ditolak' and not alasan:
            return Response(
                {'detail': 'alasan_penolakan wajib diisi jika pengajuan ditolak.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Tentukan tahap validasi berdasarkan active_role yang dimiliki user
        if not active_role or active_role not in self.TRANSITION_MAP:
            return Response(
                {'detail': "active_role wajib diisi ('dpa', 'admin_kemahasiswaan', atau 'kaprodi')."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not user_has_role(request.user, active_role):
            return Response(
                {'detail': f"Anda tidak memiliki hak akses peran '{active_role}'."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Kunci akses menggunakan Data Scoping
        scoped_qs = scope_pengajuan_queryset(
            PengajuanPoin.objects.filter(is_on_delete=False),
            request.user,
            active_role=active_role
        )
        try:
            pengajuan = scoped_qs.get(pengajuan_poin_id=pk)
        except PengajuanPoin.DoesNotExist:
            return Response(
                {'detail': 'Pengajuan tidak ditemukan atau berada di luar wilayah (scope) Anda.'},
                status=status.HTTP_403_FORBIDDEN
            )

        expected_status, next_status = self.TRANSITION_MAP[active_role]
        if pengajuan.status_validasi != expected_status:
            return Response(
                {'detail': f"Pengajuan berstatus '{pengajuan.status_validasi}', tidak dapat divalidasi pada tahap '{active_role}'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            ValidasiLog.objects.create(
                pengajuan_poin=pengajuan,
                validator_user=request.user,
                tahap_validasi=active_role,
                hasil_validasi=hasil,
                alasan_penolakan=alasan if hasil == 'ditolak' else None
            )
            pengajuan.status_validasi = next_status if hasil == 'disetujui' else 'ditolak'
            pengajuan.save(update_fields=['status_validasi', 'update_at'])

        serializer = PengajuanPoinSerializer(pengajuan, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)


class DashboardMahasiswaView(APIView):
    """GET /api/dashboard/mahasiswa/ — Hitung poin sah real-time & rincian Semester 1–8."""
    permission_classes = [IsAuthenticated, IsMahasiswa]

    def get(self, request):
        try:
            mhs = Mahasiswa.objects.select_related(
                'user', 'prodi', 'prodi__fakultas', 'tahun_akademik', 'dpa_user'
            ).get(user=request.user, status='aktif')
        except Mahasiswa.DoesNotExist:
            return Response({'detail': 'Profil mahasiswa tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        all_pengajuan = PengajuanPoin.objects.filter(mahasiswa=mhs, is_on_delete=False)
        approved_qs = all_pengajuan.filter(status_validasi='disetujui')

        total_poin = approved_qs.aggregate(
            total=Sum('rubrik_poin__bobot_poin')
        )['total'] or Decimal('0.00')

        target_kkn = mhs.tahun_akademik.minimal_poin_kkn
        persentase = round(float(total_poin) / float(target_kkn) * 100, 1) if target_kkn > 0 else 0.0

        # Rincian poin per Semester 1–8
        semesters = Semester.objects.filter(status='aktif', is_on_delete=False).order_by('nomor_semester')
        rekap_semester = []
        for sem in semesters:
            poin_sem = approved_qs.filter(semester=sem).aggregate(
                total=Sum('rubrik_poin__bobot_poin')
            )['total'] or Decimal('0.00')
            rekap_semester.append({
                'semester_id': sem.semester_id,
                'nomor_semester': sem.nomor_semester,
                'nama_semester': sem.nama_semester,
                'total_poin': float(poin_sem)
            })

        return Response({
            'mahasiswa': {
                'nim': mhs.nim,
                'nama_lengkap': mhs.user.nama_lengkap,
                'prodi': mhs.prodi.nama_prodi,
                'kode_tahun_akademik': mhs.tahun_akademik.kode_tahun_akademik,
                'tahun_angkatan': mhs.tahun_akademik.tahun_angkatan,
                'dpa_nama': mhs.dpa_user.nama_lengkap,
            },
            'ringkasan': {
                'total_poin_sah': float(total_poin),
                'minimal_poin_kkn': float(target_kkn),
                'persentase_target': min(persentase, 100.0),
                'memenuhi_syarat_kkn': total_poin >= target_kkn,
                'jumlah_disetujui': approved_qs.count(),
                'jumlah_menunggu': all_pengajuan.filter(
                    status_validasi__in=['menunggu_dpa', 'menunggu_admin', 'menunggu_kaprodi']
                ).count(),
                'jumlah_ditolak': all_pengajuan.filter(status_validasi='ditolak').count(),
            },
            'rekap_semester': rekap_semester
        }, status=status.HTTP_200_OK)