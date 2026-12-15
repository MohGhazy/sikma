from apps.accounts.models import UserRole

ROLE_PERMISSIONS = {
    'mahasiswa': [
        'dashboard.mahasiswa',
        'pengajuan.create',
        'pengajuan.view_own',
        'katalog.view',
    ],
    'dpa': [
        'validasi.view',
        'validasi.dpa',
        'katalog.view',
    ],
    'admin_kemahasiswaan': [
        'validasi.view',
        'validasi.admin',
        'katalog.view',
    ],
    'kaprodi': [
        'validasi.view',
        'validasi.kaprodi',
        'katalog.view',
    ],
    'admin_master': [
        'rubrik.manage',
        'tahun_akademik.manage',
        'users.manage',
        'katalog.view',
    ],
}


def get_permissions_for_role(role_name: str) -> list[str]:
    return ROLE_PERMISSIONS.get(role_name, [])


def user_has_permission(user, permission_code: str, active_role: str | None = None) -> bool:
    if not user or not getattr(user, 'is_authenticated', False):
        return False

    qs = UserRole.objects.filter(user=user, status='aktif', is_on_delete=False)
    if active_role:
        qs = qs.filter(role__nama_role=active_role)

    role_names = qs.values_list('role__nama_role', flat=True)
    for r_name in role_names:
        if permission_code in ROLE_PERMISSIONS.get(r_name, []):
            return True
    return False