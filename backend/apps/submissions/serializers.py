from rest_framework import serializers
from apps.submissions.models import PengajuanPoin, BuktiPengajuan, ValidasiLog


class BuktiPengajuanSerializer(serializers.ModelSerializer):
    nama_dokumen = serializers.CharField(
        source='rubrik_syarat_dokumen.jenis_dokumen.nama_dokumen', read_only=True
    )
    tipe_input = serializers.CharField(
        source='rubrik_syarat_dokumen.jenis_dokumen.tipe_input', read_only=True
    )
    is_wajib = serializers.BooleanField(
        source='rubrik_syarat_dokumen.is_wajib', read_only=True
    )
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = BuktiPengajuan
        fields = [
            'bukti_pengajuan_id', 'rubrik_syarat_dokumen_id',
            'nama_dokumen', 'tipe_input', 'is_wajib',
            'file_path', 'file_url', 'url_link'
        ]

    def get_file_url(self, obj):
        if not obj.file_path:
            return None
        request = self.context.get('request')
        url = f"/media/{obj.file_path.lstrip('/')}"
        return request.build_absolute_uri(url) if request else url


class ValidasiLogSerializer(serializers.ModelSerializer):
    validator_nama = serializers.CharField(source='validator_user.nama_lengkap', read_only=True)
    validator_username = serializers.CharField(source='validator_user.username', read_only=True)

    class Meta:
        model = ValidasiLog
        fields = [
            'validasi_log_id', 'tahap_validasi', 'hasil_validasi',
            'alasan_penolakan', 'validator_nama', 'validator_username', 'validated_at'
        ]


class PengajuanPoinSerializer(serializers.ModelSerializer):
    nim = serializers.CharField(source='mahasiswa.nim', read_only=True)
    nama_mahasiswa = serializers.CharField(source='mahasiswa.user.nama_lengkap', read_only=True)
    kode_prodi = serializers.CharField(source='mahasiswa.prodi.kode_prodi', read_only=True)
    nama_prodi = serializers.CharField(source='mahasiswa.prodi.nama_prodi', read_only=True)
    tahun_angkatan = serializers.IntegerField(source='mahasiswa.tahun_akademik.tahun_angkatan', read_only=True)

    nomor_semester = serializers.IntegerField(source='semester.nomor_semester', read_only=True)
    nama_semester = serializers.CharField(source='semester.nama_semester', read_only=True)

    unsur_nama = serializers.CharField(source='rubrik_poin.kegiatan.sub_unsur.unsur.nama_unsur', read_only=True)
    sub_unsur_nama = serializers.CharField(source='rubrik_poin.kegiatan.sub_unsur.nama_sub_unsur', read_only=True)
    kegiatan_nama = serializers.CharField(source='rubrik_poin.kegiatan.nama_kegiatan', read_only=True)
    tingkat = serializers.CharField(source='rubrik_poin.tingkat', read_only=True)
    peran_capaian = serializers.CharField(source='rubrik_poin.peran_capaian', read_only=True)
    bobot_poin = serializers.DecimalField(source='rubrik_poin.bobot_poin', max_digits=4, decimal_places=2, read_only=True)

    bukti_list = BuktiPengajuanSerializer(many=True, read_only=True)
    validasi_logs = ValidasiLogSerializer(many=True, read_only=True)
    alasan_penolakan_terakhir = serializers.SerializerMethodField()

    class Meta:
        model = PengajuanPoin
        fields = [
            'pengajuan_poin_id', 'nim', 'nama_mahasiswa', 'kode_prodi', 'nama_prodi', 'tahun_angkatan',
            'semester_id', 'nomor_semester', 'nama_semester',
            'rubrik_poin_id', 'unsur_nama', 'sub_unsur_nama', 'kegiatan_nama',
            'tingkat', 'peran_capaian', 'bobot_poin',
            'nama_acara', 'tanggal_kegiatan', 'status_validasi',
            'alasan_penolakan_terakhir', 'bukti_list', 'validasi_logs',
            'create_at', 'update_at'
        ]

    def get_alasan_penolakan_terakhir(self, obj):
        if obj.status_validasi != 'ditolak':
            return None
        last_reject = obj.validasi_logs.filter(hasil_validasi='ditolak').order_by('-validated_at').first()
        return last_reject.alasan_penolakan if last_reject else None