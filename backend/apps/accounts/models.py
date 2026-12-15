from django.db import models
from django.contrib.auth.hashers import make_password, check_password as django_check_password
from sikma_core.base_models import AuditBaseModel


class User(AuditBaseModel):
    user_id = models.BigAutoField(primary_key=True)
    username = models.CharField(max_length=100, unique=True)
    password = models.CharField(max_length=255)
    nama_lengkap = models.CharField(max_length=150)

    class Meta:
        managed = False
        db_table = 'users'

    def __str__(self):
        return f"{self.username} - {self.nama_lengkap}"

    def set_password(self, raw_password):
        self.password = make_password(raw_password)

    def check_password(self, raw_password):
        return django_check_password(raw_password, self.password)

    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False


class Role(AuditBaseModel):
    role_id = models.AutoField(primary_key=True)
    nama_role = models.CharField(max_length=50, unique=True)

    class Meta:
        managed = False
        db_table = 'roles'

    def __str__(self):
        return self.nama_role


class UserRole(AuditBaseModel):
    user_role_id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(
        User,
        on_delete=models.RESTRICT,
        db_column='user_id',
        related_name='user_roles'
    )
    role = models.ForeignKey(
        Role,
        on_delete=models.RESTRICT,
        db_column='role_id',
        related_name='user_roles'
    )
    prodi = models.ForeignKey(
        'academic.Prodi',
        on_delete=models.RESTRICT,
        db_column='prodi_id',
        null=True,
        blank=True,
        related_name='user_roles'
    )

    class Meta:
        managed = False
        db_table = 'user_roles'
        unique_together = (('user', 'role', 'prodi'),)

    def __str__(self):
        scope = f" ({self.prodi.kode_prodi})" if self.prodi_id else ""
        return f"{self.user.username} - {self.role.nama_role}{scope}"