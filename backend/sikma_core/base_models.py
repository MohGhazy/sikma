from django.db import models
from django.utils import timezone


class SoftDeleteManager(models.Manager):
    """Manager bawaan: otomatis hanya mengambil data yang belum di-soft-delete."""
    def get_queryset(self):
        return super().get_queryset().filter(is_on_delete=False)


class AuditBaseModel(models.Model):
    STATUS_CHOICES = [
        ('aktif', 'Aktif'),
        ('nonaktif', 'Nonaktif'),
    ]

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='aktif')
    create_at = models.DateTimeField(auto_now_add=True)
    update_at = models.DateTimeField(auto_now=True)
    delete_at = models.DateTimeField(null=True, blank=True)
    is_on_delete = models.BooleanField(default=False)

    objects = SoftDeleteManager()
    all_objects = models.Manager()

    class Meta:
        abstract = True

    def soft_delete(self):
        self.is_on_delete = True
        self.delete_at = timezone.now()
        self.status = 'nonaktif'
        self.save(update_fields=['is_on_delete', 'delete_at', 'status', 'update_at'])