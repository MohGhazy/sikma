from django.db import models
from sikma_core.base_models import AuditBaseModel


class PengajuanPoin(AuditBaseModel):
    STATUS_VALIDASI_CHOICES = [
        ('menunggu_dpa', 'Menunggu DPA'),
        ('menunggu_admin', 'Menunggu Admin Kemahasiswaan'),
        ('menunggu_kaprodi', 'Menunggu Kaprodi'),
        ('disetujui', 'Disetujui'),
        ('ditolak', 'Ditolak'),
    ]

    pengajuan_poin_id = models.BigAutoField(primary_key=True)
    mahasiswa = models.ForeignKey(
        'academic.Mahasiswa',
        on_delete=models.RESTRICT,
        db_column='nim',
        related_name='pengajuan_list'
    )
    rubrik_poin = models.ForeignKey(
        'rubric.RubrikPoin',
        on_delete=models.RESTRICT,
        db_column='rubrik_poin_id',
        related_name='pengajuan_list'
    )
    semester = models.ForeignKey(
        'rubric.Semester',
        on_delete=models.RESTRICT,
        db_column='semester_id',
        related_name='pengajuan_list'
    )
    nama_acara = models.CharField(max_length=255)
    tanggal_kegiatan = models.DateField()
    status_validasi = models.CharField(
        max_length=20,
        choices=STATUS_VALIDASI_CHOICES,
        default='menunggu_dpa'
    )

    class Meta:
        managed = False
        db_table = 'pengajuan_poin'
        ordering = ['-create_at']

    def __str__(self):
        return f"{self.mahasiswa_id} - {self.nama_acara} ({self.status_validasi})"


class BuktiPengajuan(AuditBaseModel):
    bukti_pengajuan_id = models.BigAutoField(primary_key=True)
    pengajuan_poin = models.ForeignKey(
        PengajuanPoin,
        on_delete=models.RESTRICT,
        db_column='pengajuan_poin_id',
        related_name='bukti_list'
    )
    rubrik_syarat_dokumen = models.ForeignKey(
        'rubric.RubrikSyaratDokumen',
        on_delete=models.RESTRICT,
        db_column='rubrik_syarat_dokumen_id',
        related_name='bukti_list'
    )
    file_path = models.CharField(max_length=255, null=True, blank=True)
    url_link = models.TextField(null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'bukti_pengajuan'

    def __str__(self):
        return f"Bukti #{self.bukti_pengajuan_id} (Pengajuan #{self.pengajuan_poin_id})"


class ValidasiLog(AuditBaseModel):
    TAHAP_CHOICES = [
        ('dpa', 'DPA'),
        ('admin_kemahasiswaan', 'Admin Kemahasiswaan'),
        ('kaprodi', 'Kaprodi'),
    ]
    HASIL_CHOICES = [
        ('disetujui', 'Disetujui'),
        ('ditolak', 'Ditolak'),
    ]

    validasi_log_id = models.BigAutoField(primary_key=True)
    pengajuan_poin = models.ForeignKey(
        PengajuanPoin,
        on_delete=models.RESTRICT,
        db_column='pengajuan_poin_id',
        related_name='validasi_logs'
    )
    validator_user = models.ForeignKey(
        'accounts.User',
        on_delete=models.RESTRICT,
        db_column='validator_user_id',
        related_name='validasi_logs'
    )
    tahap_validasi = models.CharField(max_length=25, choices=TAHAP_CHOICES)
    hasil_validasi = models.CharField(max_length=15, choices=HASIL_CHOICES)
    alasan_penolakan = models.TextField(null=True, blank=True)
    validated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'validasi_log'
        ordering = ['validated_at']

    def __str__(self):
        return f"Log #{self.validasi_log_id} - {self.tahap_validasi}: {self.hasil_validasi}"