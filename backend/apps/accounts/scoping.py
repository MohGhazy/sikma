def scope_pengajuan_queryset(queryset, user, active_role=None):
    """
    Mengunci queryset PengajuanPoin sesuai peran aktif & wilayah (Data Scoping):
    - mahasiswa           : hanya nim miliknya sendiri
    - dpa                 : hanya mahasiswa dengan dpa_user_id == user.user_id
    - admin_kemahasiswaan : seluruh mahasiswa di fakultas (semua prodi)
    - kaprodi             : hanya mahasiswa dengan prodi_id sesuai user_roles Kaprodi
    """
    user_roles = user.user_roles.select_related('role').filter(
        status='aktif',
        is_on_delete=False
    )
    role_names = list(user_roles.values_list('role__nama_role', flat=True))

    # Jika frontend mengirim header/query active_role (dari Role Switcher), validasi dulu
    if active_role and active_role in role_names:
        target_role = active_role
    elif role_names:
        target_role = role_names[0]
    else:
        return queryset.none()

    if target_role == 'mahasiswa':
        return queryset.filter(mahasiswa__user=user)

    if target_role == 'dpa':
        return queryset.filter(mahasiswa__dpa_user=user)

    if target_role == 'admin_kemahasiswaan':
        return queryset

    if target_role == 'kaprodi':
        kaprodi_prodi_ids = user_roles.filter(
            role__nama_role='kaprodi',
            prodi__isnull=False
        ).values_list('prodi_id', flat=True)
        return queryset.filter(mahasiswa__prodi_id__in=kaprodi_prodi_ids)

    return queryset.none()