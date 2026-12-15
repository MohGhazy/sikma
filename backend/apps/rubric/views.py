from django.db import transaction
from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.accounts.permissions import CanManageRubrik, user_has_role
from apps.academic.models import TahunAkademik, Mahasiswa
from apps.rubric.models import (
    Semester, Unsur, SubUnsur, Kegiatan,
    KegiatanSemester, RubrikPoin, JenisDokumen, RubrikSyaratDokumen
)
from apps.rubric.serializers import (
    TahunAkademikSerializer, SemesterSerializer, JenisDokumenSerializer,
    UnsurTreeSerializer, SubUnsurSerializer, KegiatanSerializer,
    RubrikPoinSerializer, RubrikSyaratDokumenSerializer
)


class SoftDeleteModelViewSet(viewsets.ModelViewSet):
    """Base ViewSet: setiap DELETE otomatis menjalankan soft_delete()."""
    def perform_destroy(self, instance):
        instance.soft_delete()


class TahunAkademikViewSet(viewsets.ModelViewSet):
    serializer_class = TahunAkademikSerializer

    def get_queryset(self):
        return TahunAkademik.objects.filter(
            status='aktif', is_on_delete=False
        ).order_by('-tahun_angkatan')

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated()]
        return [IsAuthenticated(), CanManageRubrik()]


class JenisDokumenViewSet(SoftDeleteModelViewSet):
    queryset = JenisDokumen.objects.filter(is_on_delete=False).order_by('nama_dokumen')
    serializer_class = JenisDokumenSerializer

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), CanManageRubrik()]
        return [IsAuthenticated()]


class UnsurViewSet(SoftDeleteModelViewSet):
    queryset = Unsur.objects.filter(is_on_delete=False).order_by('kode_unsur')
    serializer_class = UnsurTreeSerializer
    permission_classes = [IsAuthenticated, CanManageRubrik]


class SubUnsurViewSet(SoftDeleteModelViewSet):
    queryset = SubUnsur.objects.filter(is_on_delete=False)
    serializer_class = SubUnsurSerializer
    permission_classes = [IsAuthenticated, CanManageRubrik]


class KegiatanViewSet(SoftDeleteModelViewSet):
    queryset = Kegiatan.objects.filter(is_on_delete=False)
    serializer_class = KegiatanSerializer
    permission_classes = [IsAuthenticated, CanManageRubrik]


class RubrikPoinViewSet(SoftDeleteModelViewSet):
    queryset = RubrikPoin.objects.filter(is_on_delete=False)
    serializer_class = RubrikPoinSerializer
    permission_classes = [IsAuthenticated, CanManageRubrik]


class RubrikSyaratDokumenViewSet(SoftDeleteModelViewSet):
    queryset = RubrikSyaratDokumen.objects.filter(is_on_delete=False)
    serializer_class = RubrikSyaratDokumenSerializer
    permission_classes = [IsAuthenticated, CanManageRubrik]


class ClonePedomanView(APIView):
    """POST /api/tahun-akademik/{target_id}/clone/ — Salin 1 paket penuh rubrik."""
    permission_classes = [IsAuthenticated, CanManageRubrik]

    def post(self, request, pk):
        source_id = request.data.get('source_tahun_akademik_id')
        if not source_id:
            return Response(
                {'detail': 'Field source_tahun_akademik_id wajib diisi.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            target_ta = TahunAkademik.objects.get(tahun_akademik_id=pk, is_on_delete=False)
            source_ta = TahunAkademik.objects.get(tahun_akademik_id=source_id, is_on_delete=False)
        except TahunAkademik.DoesNotExist:
            return Response({'detail': 'Tahun akademik tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if target_ta.tahun_akademik_id == source_ta.tahun_akademik_id:
            return Response(
                {'detail': 'Tahun akademik sumber dan tujuan tidak boleh sama.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            unsur_list = Unsur.objects.filter(tahun_akademik=source_ta, is_on_delete=False)
            copied_rubrik = 0

            for u in unsur_list:
                new_u = Unsur.objects.create(
                    tahun_akademik=target_ta,
                    kode_unsur=u.kode_unsur,
                    nama_unsur=u.nama_unsur,
                    status=u.status
                )
                for su in u.sub_unsur_list.filter(is_on_delete=False):
                    new_su = SubUnsur.objects.create(
                        unsur=new_u,
                        nama_sub_unsur=su.nama_sub_unsur,
                        status=su.status
                    )
                    for keg in su.kegiatan_list.filter(is_on_delete=False):
                        new_keg = Kegiatan.objects.create(
                            sub_unsur=new_su,
                            nama_kegiatan=keg.nama_kegiatan,
                            status=keg.status
                        )
                        for ks in keg.kegiatan_semesters.filter(is_on_delete=False):
                            KegiatanSemester.objects.create(
                                kegiatan=new_keg,
                                semester=ks.semester,
                                status=ks.status
                            )
                        for rp in keg.rubrik_list.filter(is_on_delete=False):
                            new_rp = RubrikPoin.objects.create(
                                kegiatan=new_keg,
                                tingkat=rp.tingkat,
                                peran_capaian=rp.peran_capaian,
                                bobot_poin=rp.bobot_poin,
                                status=rp.status
                            )
                            copied_rubrik += 1
                            for sd in rp.syarat_dokumen_list.filter(is_on_delete=False):
                                RubrikSyaratDokumen.objects.create(
                                    rubrik_poin=new_rp,
                                    jenis_dokumen=sd.jenis_dokumen,
                                    is_wajib=sd.is_wajib,
                                    keterangan=sd.keterangan,
                                    status=sd.status
                                )

        return Response({
            'detail': f'Pedoman berhasil disalin dari {source_ta.kode_tahun_akademik} ke {target_ta.kode_tahun_akademik}.',
            'total_rubrik_disalin': copied_rubrik
        }, status=status.HTTP_201_CREATED)


class RubrikOptionsView(APIView):
    """GET /api/rubrik/options/?semester={1-8}&tahun_akademik_id={optional}"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        semester_param = request.query_params.get('semester')
        ta_id = request.query_params.get('tahun_akademik_id')

        # Jika user adalah mahasiswa, otomatis kunci ke tahun_akademik angkatannya
        if not ta_id and user_has_role(request.user, 'mahasiswa'):
            try:
                mhs = Mahasiswa.objects.get(user=request.user, status='aktif')
                ta_id = mhs.tahun_akademik_id
            except Mahasiswa.DoesNotExist:
                return Response({'detail': 'Profil mahasiswa tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if not ta_id:
            latest_ta = TahunAkademik.objects.filter(status='aktif', is_on_delete=False).order_by('-tahun_angkatan').first()
            ta_id = latest_ta.tahun_akademik_id if latest_ta else None

        unsur_qs = Unsur.objects.filter(
            tahun_akademik_id=ta_id,
            status='aktif',
            is_on_delete=False
        ).order_by('kode_unsur')

        serializer = UnsurTreeSerializer(
            unsur_qs,
            many=True,
            context={'semester': semester_param}
        )
        return Response({
            'tahun_akademik_id': int(ta_id) if ta_id else None,
            'semester': int(semester_param) if semester_param else None,
            'tree': serializer.data
        }, status=status.HTTP_200_OK)


class RubrikSyaratDokumenListView(APIView):
    """GET /api/rubrik/{rubrik_poin_id}/syarat-dokumen/"""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        syarat_qs = RubrikSyaratDokumen.objects.select_related('jenis_dokumen').filter(
            rubrik_poin_id=pk,
            status='aktif',
            is_on_delete=False
        )
        serializer = RubrikSyaratDokumenSerializer(syarat_qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class SemesterListView(APIView):
    """GET /api/semester/"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        semesters = Semester.objects.filter(status='aktif', is_on_delete=False).order_by('nomor_semester')
        return Response(SemesterSerializer(semesters, many=True).data)

class KegiatanToggleSemesterView(APIView):
    """
    POST /api/kegiatan/<int:pk>/toggle-semester/
    Body: { "nomor_semester": 1..8 }
    Menyalakan atau mematikan (soft delete) pemetaan kegiatan pada semester tertentu.
    """
    permission_classes = [IsAuthenticated, CanManageRubrik]

    def post(self, request, pk):
        nomor = request.data.get('nomor_semester')
        if not nomor:
            return Response(
                {'detail': 'Field nomor_semester (1-8) wajib diisi.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            kegiatan = Kegiatan.objects.get(kegiatan_id=pk, is_on_delete=False)
            semester = Semester.objects.get(nomor_semester=int(nomor), is_on_delete=False)
        except (Kegiatan.DoesNotExist, Semester.DoesNotExist, ValueError):
            return Response(
                {'detail': 'Kegiatan atau semester tidak ditemukan.'},
                status=status.HTTP_404_NOT_FOUND
            )

        existing = KegiatanSemester.all_objects.filter(
            kegiatan=kegiatan, semester=semester
        ).first()

        if existing:
            if not existing.is_on_delete and existing.status == 'aktif':
                existing.soft_delete()
                enabled = False
            else:
                existing.is_on_delete = False
                existing.status = 'aktif'
                existing.delete_at = None
                existing.save()
                enabled = True
        else:
            KegiatanSemester.objects.create(kegiatan=kegiatan, semester=semester)
            enabled = True

        aktif_list = list(
            KegiatanSemester.objects.filter(
                kegiatan=kegiatan, status='aktif', is_on_delete=False
            ).values_list('semester__nomor_semester', flat=True).order_by('semester__nomor_semester')
        )
        return Response(
            {'kegiatan_id': pk, 'nomor_semester': int(nomor), 'enabled': enabled, 'semester_aktif': aktif_list},
            status=status.HTTP_200_OK
        )


class RubrikSyaratSyncView(APIView):
    """
    PUT /api/rubrik-poin/<int:pk>/syarat-dokumen/
    Body: { "syarat": [{ "jenis_dokumen_id": 1, "is_wajib": true }, ...] }
    Menyinkronkan seluruh daftar syarat dokumen milik 1 baris rubrik_poin (tambah/ubah/soft delete).
    """
    permission_classes = [IsAuthenticated, CanManageRubrik]

    def put(self, request, pk):
        syarat_input = request.data.get('syarat', [])
        if not isinstance(syarat_input, list):
            return Response(
                {'detail': 'Field syarat harus berupa list.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            rubrik = RubrikPoin.objects.get(rubrik_poin_id=pk, is_on_delete=False)
        except RubrikPoin.DoesNotExist:
            return Response({'detail': 'Rubrik poin tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        desired = {}
        for item in syarat_input:
            jd_id = item.get('jenis_dokumen_id')
            if jd_id:
                desired[int(jd_id)] = bool(item.get('is_wajib', True))

        with transaction.atomic():
            existing_rows = RubrikSyaratDokumen.all_objects.filter(rubrik_poin=rubrik)
            for row in existing_rows:
                if row.jenis_dokumen_id in desired:
                    row.is_wajib = desired.pop(row.jenis_dokumen_id)
                    row.status = 'aktif'
                    row.is_on_delete = False
                    row.delete_at = None
                    row.save()
                elif not row.is_on_delete:
                    row.soft_delete()

            for jd_id, is_wajib in desired.items():
                RubrikSyaratDokumen.objects.create(
                    rubrik_poin=rubrik,
                    jenis_dokumen_id=jd_id,
                    is_wajib=is_wajib
                )

        return Response({'detail': 'Syarat dokumen rubrik berhasil diperbarui.'}, status=status.HTTP_200_OK)