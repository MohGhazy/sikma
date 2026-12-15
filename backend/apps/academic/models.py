from django.db import models
from sikma_core.base_models import AuditBaseModel


class Fakultas(AuditBaseModel):
    fakultas_id = models.AutoField(primary_key=True)
    kode_fakultas = models.CharField(max_length=20, unique=True)
    nama_fakultas = models.CharField(max_length=150)

    class Meta:
        managed = False
        db_table = 'fakultas'

    def __str__(self):
        return f"{self.kode_fakultas} - {self.nama_fakultas}"


class Prodi(AuditBaseModel):
    prodi_id = models.AutoField(primary_key=True)
    fakultas = models.ForeignKey(
        Fakultas,
        on_delete=models.RESTRICT,
        db_column='fakultas_id',
        related_name='prodi_list'
    )
    kode_prodi = models.CharField(max_length=20, unique=True)
    nama_prodi = models.CharField(max_length=150)

    class Meta:
        managed = False
        db_table = 'prodi'

    def __str__(self):
        return f"{self.kode_prodi} - {self.nama_prodi}"


class TahunAkademik(AuditBaseModel):
    tahun_akademik_id = models.AutoField(primary_key=True)
    kode_tahun_akademik = models.CharField(max_length=20, unique=True)
    tahun_angkatan = models.IntegerField(unique=True)
    minimal_poin_kkn = models.DecimalField(max_digits=5, decimal_places=2, default=0.00)
    nomor_sk_pedoman = models.CharField(max_length=100, null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'tahun_akademik'

    def __str__(self):
        return f"{self.kode_tahun_akademik} (Angkatan {self.tahun_angkatan})"


class Mahasiswa(AuditBaseModel):
    nim = models.CharField(max_length=30, primary_key=True)
    user = models.OneToOneField(
        'accounts.User',
        on_delete=models.RESTRICT,
        db_column='user_id',
        related_name='mahasiswa_profile'
    )
    prodi = models.ForeignKey(
        Prodi,
        on_delete=models.RESTRICT,
        db_column='prodi_id',
        related_name='mahasiswa_list'
    )
    tahun_akademik = models.ForeignKey(
        TahunAkademik,
        on_delete=models.RESTRICT,
        db_column='tahun_akademik_id',
        related_name='mahasiswa_list'
    )
    dpa_user = models.ForeignKey(
        'accounts.User',
        on_delete=models.RESTRICT,
        db_column='dpa_user_id',
        related_name='mahasiswa_bimbingan'
    )

    class Meta:
        managed = False
        db_table = 'mahasiswa'

    def __str__(self):
        return f"{self.nim} - {self.user.nama_lengkap}"