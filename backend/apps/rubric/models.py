from django.db import models
from sikma_core.base_models import AuditBaseModel


class Semester(AuditBaseModel):
    JENIS_CHOICES = [
        ('ganjil', 'Ganjil'),
        ('genap', 'Genap'),
    ]

    semester_id = models.AutoField(primary_key=True)
    nomor_semester = models.PositiveSmallIntegerField(unique=True)
    nama_semester = models.CharField(max_length=50)
    jenis_semester = models.CharField(max_length=10, choices=JENIS_CHOICES)

    class Meta:
        managed = False
        db_table = 'semester'
        ordering = ['nomor_semester']

    def __str__(self):
        return self.nama_semester


class Unsur(AuditBaseModel):
    unsur_id = models.AutoField(primary_key=True)
    tahun_akademik = models.ForeignKey(
        'academic.TahunAkademik',
        on_delete=models.RESTRICT,
        db_column='tahun_akademik_id',
        related_name='unsur_list'
    )
    kode_unsur = models.CharField(max_length=20)
    nama_unsur = models.CharField(max_length=200)

    class Meta:
        managed = False
        db_table = 'unsur'
        unique_together = (('tahun_akademik', 'kode_unsur'),)

    def __str__(self):
        return f"[{self.kode_unsur}] {self.nama_unsur}"


class SubUnsur(AuditBaseModel):
    sub_unsur_id = models.AutoField(primary_key=True)
    unsur = models.ForeignKey(
        Unsur,
        on_delete=models.RESTRICT,
        db_column='unsur_id',
        related_name='sub_unsur_list'
    )
    nama_sub_unsur = models.CharField(max_length=255)

    class Meta:
        managed = False
        db_table = 'sub_unsur'

    def __str__(self):
        return self.nama_sub_unsur


class Kegiatan(AuditBaseModel):
    kegiatan_id = models.AutoField(primary_key=True)
    sub_unsur = models.ForeignKey(
        SubUnsur,
        on_delete=models.RESTRICT,
        db_column='sub_unsur_id',
        related_name='kegiatan_list'
    )
    nama_kegiatan = models.TextField()

    class Meta:
        managed = False
        db_table = 'kegiatan'

    def __str__(self):
        return self.nama_kegiatan[:80]


class KegiatanSemester(AuditBaseModel):
    kegiatan_semester_id = models.AutoField(primary_key=True)
    kegiatan = models.ForeignKey(
        Kegiatan,
        on_delete=models.RESTRICT,
        db_column='kegiatan_id',
        related_name='kegiatan_semesters'
    )
    semester = models.ForeignKey(
        Semester,
        on_delete=models.RESTRICT,
        db_column='semester_id',
        related_name='kegiatan_semesters'
    )

    class Meta:
        managed = False
        db_table = 'kegiatan_semester'
        unique_together = (('kegiatan', 'semester'),)

    def __str__(self):
        return f"{self.kegiatan_id} - {self.semester.nama_semester}"


class RubrikPoin(AuditBaseModel):
    rubrik_poin_id = models.AutoField(primary_key=True)
    kegiatan = models.ForeignKey(
        Kegiatan,
        on_delete=models.RESTRICT,
        db_column='kegiatan_id',
        related_name='rubrik_list'
    )
    tingkat = models.CharField(max_length=100, null=True, blank=True)
    peran_capaian = models.CharField(max_length=100, null=True, blank=True)
    bobot_poin = models.DecimalField(max_digits=4, decimal_places=2)

    class Meta:
        managed = False
        db_table = 'rubrik_poin'

    def __str__(self):
        return f"{self.tingkat or '-'} | {self.peran_capaian or '-'} ({self.bobot_poin} poin)"


class JenisDokumen(AuditBaseModel):
    TIPE_INPUT_CHOICES = [
        ('file', 'File'),
        ('link', 'Link'),
        ('file_atau_link', 'File atau Link'),
    ]

    jenis_dokumen_id = models.AutoField(primary_key=True)
    nama_dokumen = models.CharField(max_length=150, unique=True)
    tipe_input = models.CharField(max_length=20, choices=TIPE_INPUT_CHOICES, default='file')

    class Meta:
        managed = False
        db_table = 'jenis_dokumen'

    def __str__(self):
        return f"{self.nama_dokumen} ({self.tipe_input})"


class RubrikSyaratDokumen(AuditBaseModel):
    rubrik_syarat_dokumen_id = models.AutoField(primary_key=True)
    rubrik_poin = models.ForeignKey(
        RubrikPoin,
        on_delete=models.RESTRICT,
        db_column='rubrik_poin_id',
        related_name='syarat_dokumen_list'
    )
    jenis_dokumen = models.ForeignKey(
        JenisDokumen,
        on_delete=models.RESTRICT,
        db_column='jenis_dokumen_id',
        related_name='rubrik_syarat_list'
    )
    is_wajib = models.BooleanField(default=True)
    keterangan = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'rubrik_syarat_dokumen'
        unique_together = (('rubrik_poin', 'jenis_dokumen'),)

    def __str__(self):
        wajib = "Wajib" if self.is_wajib else "Opsional"
        return f"{self.rubrik_poin_id} - {self.jenis_dokumen.nama_dokumen} ({wajib})"