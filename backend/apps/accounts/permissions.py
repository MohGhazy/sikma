from rest_framework.permissions import BasePermission
from apps.accounts.rbac import user_has_permission


def user_has_role(user, role_names):
    """Helper mengecek apakah user memiliki salah satu role aktif."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if isinstance(role_names, str):
        role_names = [role_names]
    return user.user_roles.filter(
        role__nama_role__in=role_names,
        status='aktif',
        is_on_delete=False
    ).exists()


class IsMahasiswa(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, 'mahasiswa')


class IsDPA(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, 'dpa')


class IsAdminKemahasiswaan(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, 'admin_kemahasiswaan')


class IsKaprodi(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, 'kaprodi')


class IsAdminMaster(BasePermission):
    def has_permission(self, request, view):
        return user_has_role(request.user, 'admin_master')


class IsVerifikator(BasePermission):
    """Mengizinkan DPA, Admin Kemahasiswaan, atau Kaprodi."""
    def has_permission(self, request, view):
        return user_has_role(request.user, ['dpa', 'admin_kemahasiswaan', 'kaprodi'])


class CanManageRubrik(BasePermission):
    """Izin mengelola Master Rubrik, Tahun Akademik, & Clone Pedoman."""
    def has_permission(self, request, view):
        return user_has_permission(request.user, 'rubrik.manage')


class CanManageUsers(BasePermission):
    """Izin mengelola Pengguna & Multi-Role."""
    def has_permission(self, request, view):
        return user_has_permission(request.user, 'users.manage')