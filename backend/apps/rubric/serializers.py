from rest_framework import serializers
from apps.academic.models import TahunAkademik
from apps.rubric.models import (
    Semester, Unsur, SubUnsur, Kegiatan,
    KegiatanSemester, RubrikPoin, JenisDokumen, RubrikSyaratDokumen
)


class TahunAkademikSerializer(serializers.ModelSerializer):
    class Meta:
        model = TahunAkademik
        fields = [
            'tahun_akademik_id', 'kode_tahun_akademik', 'tahun_angkatan',
            'minimal_poin_kkn', 'nomor_sk_pedoman', 'status'
        ]


class SemesterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Semester
        fields = ['semester_id', 'nomor_semester', 'nama_semester', 'jenis_semester']


class JenisDokumenSerializer(serializers.ModelSerializer):
    class Meta:
        model = JenisDokumen
        fields = ['jenis_dokumen_id', 'nama_dokumen', 'tipe_input', 'status']


class RubrikSyaratDokumenSerializer(serializers.ModelSerializer):
    nama_dokumen = serializers.CharField(source='jenis_dokumen.nama_dokumen', read_only=True)
    tipe_input = serializers.CharField(source='jenis_dokumen.tipe_input', read_only=True)

    class Meta:
        model = RubrikSyaratDokumen
        fields = [
            'rubrik_syarat_dokumen_id', 'rubrik_poin', 'jenis_dokumen',
            'nama_dokumen', 'tipe_input', 'is_wajib', 'keterangan', 'status'
        ]


class RubrikPoinSerializer(serializers.ModelSerializer):
    syarat_dokumen = serializers.SerializerMethodField()

    class Meta:
        model = RubrikPoin
        fields = [
            'rubrik_poin_id', 'kegiatan', 'tingkat', 'peran_capaian',
            'bobot_poin', 'status', 'syarat_dokumen'
        ]

    def get_syarat_dokumen(self, obj):
        qs = obj.syarat_dokumen_list.select_related('jenis_dokumen').filter(
            status='aktif', is_on_delete=False
        )
        return RubrikSyaratDokumenSerializer(qs, many=True).data


class KegiatanSerializer(serializers.ModelSerializer):
    rubrik_list = serializers.SerializerMethodField()
    semester_aktif = serializers.SerializerMethodField()

    class Meta:
        model = Kegiatan
        fields = [
            'kegiatan_id', 'sub_unsur', 'nama_kegiatan',
            'status', 'semester_aktif', 'rubrik_list'
        ]

    def get_rubrik_list(self, obj):
        qs = obj.rubrik_list.filter(status='aktif', is_on_delete=False)
        return RubrikPoinSerializer(qs, many=True).data

    def get_semester_aktif(self, obj):
        return list(
            obj.kegiatan_semesters.filter(status='aktif', is_on_delete=False)
            .values_list('semester__nomor_semester', flat=True)
        )


class SubUnsurSerializer(serializers.ModelSerializer):
    kegiatan_list = serializers.SerializerMethodField()

    class Meta:
        model = SubUnsur
        fields = ['sub_unsur_id', 'unsur', 'nama_sub_unsur', 'status', 'kegiatan_list']

    def get_kegiatan_list(self, obj):
        semester_num = self.context.get('semester')
        qs = obj.kegiatan_list.filter(status='aktif', is_on_delete=False)
        if semester_num:
            qs = qs.filter(
                kegiatan_semesters__semester__nomor_semester=semester_num,
                kegiatan_semesters__status='aktif',
                kegiatan_semesters__is_on_delete=False
            ).distinct()
        return KegiatanSerializer(qs, many=True, context=self.context).data


class UnsurTreeSerializer(serializers.ModelSerializer):
    sub_unsur_list = serializers.SerializerMethodField()

    class Meta:
        model = Unsur
        fields = [
            'unsur_id', 'tahun_akademik', 'kode_unsur',
            'nama_unsur', 'status', 'sub_unsur_list'
        ]

    def get_sub_unsur_list(self, obj):
        qs = obj.sub_unsur_list.filter(status='aktif', is_on_delete=False)
        return SubUnsurSerializer(qs, many=True, context=self.context).data