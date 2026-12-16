from django.db import transaction
from apps.accounts.models import User, Role, UserRole
from apps.accounts.permissions import CanManageUsers
from apps.academic.models import Fakultas, Prodi, Mahasiswa, TahunAkademik

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError


from django.db import transaction

from apps.accounts.models import User, Role, UserRole
from apps.accounts.permissions import CanManageUsers
from apps.accounts.serializers import LoginSerializer, UserProfileSerializer

from apps.academic.models import Prodi

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        username = serializer.validated_data['username']
        password = serializer.validated_data['password']

        try:
            user = User.objects.get(username=username, status='aktif')
        except User.DoesNotExist:
            return Response(
                {'detail': 'Username atau password salah.'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        if not user.check_password(password):
            return Response(
                {'detail': 'Username atau password salah.'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        # Generate JWT Token (menyimpan user_id kustom SIKMA)
        refresh = RefreshToken()
        refresh['user_id'] = user.user_id
        refresh['username'] = user.username

        profile_data = UserProfileSerializer(user).data

        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': profile_data
        }, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)


class RefreshTokenView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response(
                {'detail': 'Refresh token wajib dikirim.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            token = RefreshToken(refresh_token)
            return Response({
                'access': str(token.access_token)
            }, status=status.HTTP_200_OK)
        except TokenError:
            return Response(
                {'detail': 'Refresh token tidak valid atau sudah kedaluwarsa.'},
                status=status.HTTP_401_UNAUTHORIZED
            )

class AdminUserListCreateView(APIView):
    """
    GET  /api/auth/admin/users/?include_inactive=true|false
    POST /api/auth/admin/users/ -> Tambah user + role awal + (opsional) profil mahasiswa
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def get(self, request):
        include_inactive = request.query_params.get('include_inactive') == 'true'
        manager = User.all_objects if include_inactive else User.objects
        qs = manager.prefetch_related('user_roles__role', 'user_roles__prodi').order_by('-update_at')
        if not include_inactive:
            qs = qs.filter(status='aktif', is_on_delete=False)
        serializer = UserProfileSerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        nama_lengkap = (request.data.get('nama_lengkap') or '').strip()
        password = (request.data.get('password') or '').strip() or 'sikma123'
        role_id = request.data.get('role_id')
        prodi_id = request.data.get('prodi_id') or None
        mahasiswa_data = request.data.get('mahasiswa_profile')

        if not username or not nama_lengkap:
            return Response(
                {'detail': 'username dan nama_lengkap wajib diisi.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.all_objects.filter(username=username).exists():
            return Response(
                {'detail': f"Username '{username}' sudah terdaftar."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            with transaction.atomic():
                user = User(username=username, nama_lengkap=nama_lengkap, password='')
                user.set_password(password)
                user.save()

                if role_id:
                    role_obj = Role.objects.filter(role_id=role_id).first()
                    effective_prodi_id = (
                        None
                        if (role_obj and role_obj.nama_role == 'admin_master')
                        else prodi_id
                    )
                    UserRole.objects.create(
                        user=user,
                        role_id=role_id,
                        prodi_id=effective_prodi_id
                    )

                if isinstance(mahasiswa_data, dict):
                    nim = (mahasiswa_data.get('nim') or username).strip()
                    m_prodi = mahasiswa_data.get('prodi_id') or prodi_id
                    m_ta = mahasiswa_data.get('tahun_akademik_id')
                    m_dpa = mahasiswa_data.get('dpa_user_id')

                    if not all([nim, m_prodi, m_ta, m_dpa]):
                        raise ValueError('Profil mahasiswa membutuhkan NIM, Prodi, Tahun Akademik, dan DPA.')

                    if Mahasiswa.all_objects.filter(nim=nim).exists():
                        raise ValueError(f"NIM '{nim}' sudah terdaftar.")

                    Mahasiswa.objects.create(
                        nim=nim,
                        user=user,
                        prodi_id=m_prodi,
                        tahun_akademik_id=m_ta,
                        dpa_user_id=m_dpa
                    )
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(UserProfileSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminUserDetailUpdateView(APIView):
    """
    PATCH  /api/auth/admin/users/<user_id>/ -> Edit nama/username, reset password, toggle status, & update profil mahasiswa/DPA
    DELETE /api/auth/admin/users/<user_id>/ -> Soft delete user
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def patch(self, request, user_id):
        try:
            user = User.all_objects.get(user_id=user_id)
        except User.DoesNotExist:
            return Response({'detail': 'Pengguna tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        username = request.data.get('username')
        nama_lengkap = request.data.get('nama_lengkap')
        new_password = (request.data.get('password') or '').strip()
        new_status = request.data.get('status')
        mahasiswa_data = request.data.get('mahasiswa_profile')

        if username is not None:
            username = username.strip()
            if not username:
                return Response({'detail': 'Username tidak boleh kosong.'}, status=status.HTTP_400_BAD_REQUEST)
            if User.all_objects.filter(username=username).exclude(user_id=user_id).exists():
                return Response({'detail': f"Username '{username}' sudah dipakai akun lain."}, status=status.HTTP_400_BAD_REQUEST)
            user.username = username

        if nama_lengkap is not None:
            nama_lengkap = nama_lengkap.strip()
            if not nama_lengkap:
                return Response({'detail': 'Nama lengkap tidak boleh kosong.'}, status=status.HTTP_400_BAD_REQUEST)
            user.nama_lengkap = nama_lengkap

        if new_password:
            user.set_password(new_password)

        if new_status in ('aktif', 'nonaktif'):
            if new_status == 'nonaktif':
                user.soft_delete()
            else:
                user.status = 'aktif'
                user.is_on_delete = False
                user.delete_at = None

        try:
            with transaction.atomic():
                user.save()

                if isinstance(mahasiswa_data, dict):
                    m_prodi = mahasiswa_data.get('prodi_id')
                    m_ta = mahasiswa_data.get('tahun_akademik_id')
                    m_dpa = mahasiswa_data.get('dpa_user_id')
                    nim = (mahasiswa_data.get('nim') or user.username).strip()

                    if all([m_prodi, m_ta, m_dpa]):
                        mhs = Mahasiswa.all_objects.filter(user=user).first()
                        if mhs:
                            mhs.prodi_id = m_prodi
                            mhs.tahun_akademik_id = m_ta
                            mhs.dpa_user_id = m_dpa
                            mhs.status = 'aktif'
                            mhs.is_on_delete = False
                            mhs.delete_at = None
                            mhs.save()
                        else:
                            if Mahasiswa.all_objects.filter(nim=nim).exists():
                                raise ValueError(f"NIM '{nim}' sudah terdaftar pada akun lain.")
                            Mahasiswa.objects.create(
                                nim=nim,
                                user=user,
                                prodi_id=m_prodi,
                                tahun_akademik_id=m_ta,
                                dpa_user_id=m_dpa
                            )
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(UserProfileSerializer(user).data, status=status.HTTP_200_OK)

    def delete(self, request, user_id):
        try:
            user = User.objects.get(user_id=user_id)
            user.soft_delete()
        except User.DoesNotExist:
            return Response({'detail': 'Pengguna tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'detail': 'Pengguna berhasil dinonaktifkan.'}, status=status.HTTP_200_OK)


class AdminUserRoleManageView(APIView):
    """
    POST   /api/auth/admin/users/<user_id>/roles/ -> Tambah jabatan (role + prodi_id) ke user
    DELETE /api/auth/admin/users/<user_id>/roles/?user_role_id=... -> Soft delete user_role_id
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def post(self, request, user_id):
        role_id = request.data.get('role_id')
        prodi_id = request.data.get('prodi_id') or None

        if not role_id:
            return Response({'detail': 'role_id wajib diisi.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.all_objects.get(user_id=user_id)
            role_obj = Role.objects.get(role_id=role_id)
        except (User.DoesNotExist, Role.DoesNotExist):
            return Response({'detail': 'Pengguna atau role tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if role_obj.nama_role == 'admin_master':
            prodi_id = None

        ur, created = UserRole.all_objects.get_or_create(
            user=user,
            role=role_obj,
            prodi_id=prodi_id,
            defaults={'status': 'aktif', 'is_on_delete': False}
        )
        if not created:
            ur.status = 'aktif'
            ur.is_on_delete = False
            ur.delete_at = None
            ur.save()

        return Response(UserProfileSerializer(user).data, status=status.HTTP_200_OK)

    def delete(self, request, user_id):
        user_role_id = request.query_params.get('user_role_id')
        if not user_role_id:
            return Response({'detail': 'Parameter user_role_id wajib diisi.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            ur = UserRole.objects.get(user_role_id=user_role_id, user_id=user_id)
            ur.soft_delete()
        except UserRole.DoesNotExist:
            return Response({'detail': 'Role pengguna tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        user = User.all_objects.get(user_id=user_id)
        return Response(UserProfileSerializer(user).data, status=status.HTTP_200_OK)


class AdminMetaOptionsView(APIView):
    """GET /api/auth/admin/meta/ -> Daftar Roles, Prodi, Tahun Akademik, & Dosen DPA."""
    permission_classes = [IsAuthenticated, CanManageUsers]

    def get(self, request):
        roles = list(Role.objects.filter(status='aktif').values('role_id', 'nama_role'))
        prodi = list(
            Prodi.objects.select_related('fakultas')
            .filter(status='aktif')
            .values('prodi_id', 'kode_prodi', 'nama_prodi', 'fakultas__nama_fakultas')
        )
        tahun_akademik = list(
            TahunAkademik.objects.filter(status='aktif')
            .order_by('-tahun_angkatan')
            .values('tahun_akademik_id', 'kode_tahun_akademik', 'tahun_angkatan', 'minimal_poin_kkn')
        )
        dpa_list = list(
            User.objects.filter(
                status='aktif',
                user_roles__role__nama_role='dpa',
                user_roles__status='aktif',
                user_roles__is_on_delete=False
            ).distinct().values('user_id', 'username', 'nama_lengkap')
        )
        return Response(
            {
                'roles': roles,
                'prodi': prodi,
                'tahun_akademik': tahun_akademik,
                'dpa_list': dpa_list,
            },
            status=status.HTTP_200_OK
        )

class AdminFakultasListCreateView(APIView):
    """
    GET  /api/auth/admin/fakultas/?include_inactive=true|false
    POST /api/auth/admin/fakultas/ -> Tambah Fakultas baru (atau restore jika kode pernah di-soft delete)
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def get(self, request):
        include_inactive = request.query_params.get('include_inactive') == 'true'
        manager = Fakultas.all_objects if include_inactive else Fakultas.objects
        qs = manager.all().order_by('kode_fakultas')
        if not include_inactive:
            qs = qs.filter(status='aktif', is_on_delete=False)

        data = []
        for f in qs:
            jumlah_prodi = Prodi.objects.filter(
                fakultas=f, status='aktif', is_on_delete=False
            ).count()
            data.append({
                'fakultas_id': f.fakultas_id,
                'kode_fakultas': f.kode_fakultas,
                'nama_fakultas': f.nama_fakultas,
                'status': f.status,
                'jumlah_prodi': jumlah_prodi,
            })
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        kode = (request.data.get('kode_fakultas') or '').strip().upper()
        nama = (request.data.get('nama_fakultas') or '').strip()

        if not kode or not nama:
            return Response(
                {'detail': 'Kode fakultas dan nama fakultas wajib diisi.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        existing = Fakultas.all_objects.filter(kode_fakultas__iexact=kode).first()
        if existing:
            if not existing.is_on_delete and existing.status == 'aktif':
                return Response(
                    {'detail': f"Kode fakultas '{kode}' sudah terdaftar dan aktif."},
                    status=status.HTTP_400_BAD_REQUEST
                )
            # Pulihkan baris yang pernah di-soft delete agar tidak bentrok unique=True
            existing.kode_fakultas = kode
            existing.nama_fakultas = nama
            existing.status = 'aktif'
            existing.is_on_delete = False
            existing.delete_at = None
            existing.save()
            fak = existing
        else:
            fak = Fakultas.objects.create(kode_fakultas=kode, nama_fakultas=nama)

        return Response(
            {
                'fakultas_id': fak.fakultas_id,
                'kode_fakultas': fak.kode_fakultas,
                'nama_fakultas': fak.nama_fakultas,
                'status': fak.status,
                'jumlah_prodi': Prodi.objects.filter(
                    fakultas=fak, status='aktif', is_on_delete=False
                ).count(),
            },
            status=status.HTTP_201_CREATED
        )


class AdminFakultasDetailView(APIView):
    """
    PATCH  /api/auth/admin/fakultas/<int:pk>/ -> Edit kode/nama atau aktif/nonaktifkan Fakultas
    DELETE /api/auth/admin/fakultas/<int:pk>/ -> Soft delete Fakultas
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def patch(self, request, pk):
        try:
            fak = Fakultas.all_objects.get(fakultas_id=pk)
        except Fakultas.DoesNotExist:
            return Response({'detail': 'Fakultas tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        kode = request.data.get('kode_fakultas')
        nama = request.data.get('nama_fakultas')
        new_status = request.data.get('status')

        if kode is not None:
            kode = kode.strip().upper()
            if not kode:
                return Response({'detail': 'Kode fakultas tidak boleh kosong.'}, status=status.HTTP_400_BAD_REQUEST)
            if Fakultas.all_objects.filter(kode_fakultas__iexact=kode).exclude(fakultas_id=pk).exists():
                return Response({'detail': f"Kode fakultas '{kode}' sudah digunakan."}, status=status.HTTP_400_BAD_REQUEST)
            fak.kode_fakultas = kode

        if nama is not None:
            nama = nama.strip()
            if not nama:
                return Response({'detail': 'Nama fakultas tidak boleh kosong.'}, status=status.HTTP_400_BAD_REQUEST)
            fak.nama_fakultas = nama

        if new_status in ('aktif', 'nonaktif'):
            if new_status == 'nonaktif':
                has_active_prodi = Prodi.objects.filter(
                    fakultas=fak, status='aktif', is_on_delete=False
                ).exists()
                if has_active_prodi:
                    return Response(
                        {'detail': 'Fakultas tidak dapat dinonaktifkan karena masih memiliki Program Studi aktif.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                fak.soft_delete()
            else:
                fak.status = 'aktif'
                fak.is_on_delete = False
                fak.delete_at = None

        fak.save()
        return Response(
            {
                'fakultas_id': fak.fakultas_id,
                'kode_fakultas': fak.kode_fakultas,
                'nama_fakultas': fak.nama_fakultas,
                'status': fak.status,
                'jumlah_prodi': Prodi.objects.filter(
                    fakultas=fak, status='aktif', is_on_delete=False
                ).count(),
            },
            status=status.HTTP_200_OK
        )

    def delete(self, request, pk):
        try:
            fak = Fakultas.objects.get(fakultas_id=pk)
        except Fakultas.DoesNotExist:
            return Response({'detail': 'Fakultas tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if Prodi.objects.filter(fakultas=fak, status='aktif', is_on_delete=False).exists():
            return Response(
                {'detail': 'Fakultas tidak dapat dinonaktifkan karena masih memiliki Program Studi aktif.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        fak.soft_delete()
        return Response({'detail': 'Fakultas berhasil dinonaktifkan.'}, status=status.HTTP_200_OK)


class AdminProdiListCreateView(APIView):
    """
    GET  /api/auth/admin/prodi/?include_inactive=true|false
    POST /api/auth/admin/prodi/ -> Tambah Program Studi baru (atau restore jika kode pernah di-soft delete)
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def get(self, request):
        include_inactive = request.query_params.get('include_inactive') == 'true'
        manager = Prodi.all_objects if include_inactive else Prodi.objects
        qs = manager.select_related('fakultas').all().order_by('fakultas__kode_fakultas', 'kode_prodi')
        if not include_inactive:
            qs = qs.filter(status='aktif', is_on_delete=False)

        data = []
        for p in qs:
            jumlah_mhs = Mahasiswa.objects.filter(
                prodi=p, status='aktif', is_on_delete=False
            ).count()
            data.append({
                'prodi_id': p.prodi_id,
                'fakultas_id': p.fakultas_id,
                'kode_fakultas': p.fakultas.kode_fakultas,
                'nama_fakultas': p.fakultas.nama_fakultas,
                'kode_prodi': p.kode_prodi,
                'nama_prodi': p.nama_prodi,
                'status': p.status,
                'jumlah_mahasiswa': jumlah_mhs,
            })
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        fakultas_id = request.data.get('fakultas_id')
        kode = (request.data.get('kode_prodi') or '').strip().upper()
        nama = (request.data.get('nama_prodi') or '').strip()

        if not fakultas_id or not kode or not nama:
            return Response(
                {'detail': 'Fakultas induk, kode prodi, dan nama program studi wajib diisi.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            fak = Fakultas.objects.get(fakultas_id=fakultas_id, status='aktif', is_on_delete=False)
        except Fakultas.DoesNotExist:
            return Response({'detail': 'Fakultas induk tidak ditemukan atau tidak aktif.'}, status=status.HTTP_404_NOT_FOUND)

        existing = Prodi.all_objects.filter(kode_prodi__iexact=kode).first()
        if existing:
            if not existing.is_on_delete and existing.status == 'aktif':
                return Response(
                    {'detail': f"Kode program studi '{kode}' sudah terdaftar dan aktif."},
                    status=status.HTTP_400_BAD_REQUEST
                )
            existing.fakultas = fak
            existing.kode_prodi = kode
            existing.nama_prodi = nama
            existing.status = 'aktif'
            existing.is_on_delete = False
            existing.delete_at = None
            existing.save()
            prodi = existing
        else:
            prodi = Prodi.objects.create(fakultas=fak, kode_prodi=kode, nama_prodi=nama)

        return Response(
            {
                'prodi_id': prodi.prodi_id,
                'fakultas_id': fak.fakultas_id,
                'kode_fakultas': fak.kode_fakultas,
                'nama_fakultas': fak.nama_fakultas,
                'kode_prodi': prodi.kode_prodi,
                'nama_prodi': prodi.nama_prodi,
                'status': prodi.status,
                'jumlah_mahasiswa': Mahasiswa.objects.filter(
                    prodi=prodi, status='aktif', is_on_delete=False
                ).count(),
            },
            status=status.HTTP_201_CREATED
        )


class AdminProdiDetailView(APIView):
    """
    PATCH  /api/auth/admin/prodi/<int:pk>/ -> Edit fakultas induk/kode/nama atau aktif/nonaktifkan Prodi
    DELETE /api/auth/admin/prodi/<int:pk>/ -> Soft delete Prodi
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def patch(self, request, pk):
        try:
            prodi = Prodi.all_objects.select_related('fakultas').get(prodi_id=pk)
        except Prodi.DoesNotExist:
            return Response({'detail': 'Program studi tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        fakultas_id = request.data.get('fakultas_id')
        kode = request.data.get('kode_prodi')
        nama = request.data.get('nama_prodi')
        new_status = request.data.get('status')

        if fakultas_id is not None:
            try:
                fak = Fakultas.objects.get(fakultas_id=fakultas_id, status='aktif', is_on_delete=False)
                prodi.fakultas = fak
            except Fakultas.DoesNotExist:
                return Response({'detail': 'Fakultas induk tidak valid atau tidak aktif.'}, status=status.HTTP_400_BAD_REQUEST)

        if kode is not None:
            kode = kode.strip().upper()
            if not kode:
                return Response({'detail': 'Kode prodi tidak boleh kosong.'}, status=status.HTTP_400_BAD_REQUEST)
            if Prodi.all_objects.filter(kode_prodi__iexact=kode).exclude(prodi_id=pk).exists():
                return Response({'detail': f"Kode prodi '{kode}' sudah digunakan."}, status=status.HTTP_400_BAD_REQUEST)
            prodi.kode_prodi = kode

        if nama is not None:
            nama = nama.strip()
            if not nama:
                return Response({'detail': 'Nama program studi tidak boleh kosong.'}, status=status.HTTP_400_BAD_REQUEST)
            prodi.nama_prodi = nama

        if new_status in ('aktif', 'nonaktif'):
            if new_status == 'nonaktif':
                has_active_mhs = Mahasiswa.objects.filter(
                    prodi=prodi, status='aktif', is_on_delete=False
                ).exists()
                if has_active_mhs:
                    return Response(
                        {'detail': 'Program studi tidak dapat dinonaktifkan karena masih memiliki mahasiswa aktif.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                prodi.soft_delete()
            else:
                if prodi.fakultas.is_on_delete or prodi.fakultas.status != 'aktif':
                    return Response(
                        {'detail': 'Aktifkan Fakultas induk terlebih dahulu sebelum mengaktifkan Program Studi ini.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                prodi.status = 'aktif'
                prodi.is_on_delete = False
                prodi.delete_at = None

        prodi.save()
        return Response(
            {
                'prodi_id': prodi.prodi_id,
                'fakultas_id': prodi.fakultas_id,
                'kode_fakultas': prodi.fakultas.kode_fakultas,
                'nama_fakultas': prodi.fakultas.nama_fakultas,
                'kode_prodi': prodi.kode_prodi,
                'nama_prodi': prodi.nama_prodi,
                'status': prodi.status,
                'jumlah_mahasiswa': Mahasiswa.objects.filter(
                    prodi=prodi, status='aktif', is_on_delete=False
                ).count(),
            },
            status=status.HTTP_200_OK
        )

    def delete(self, request, pk):
        try:
            prodi = Prodi.objects.get(prodi_id=pk)
        except Prodi.DoesNotExist:
            return Response({'detail': 'Program studi tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if Mahasiswa.objects.filter(prodi=prodi, status='aktif', is_on_delete=False).exists():
            return Response(
                {'detail': 'Program studi tidak dapat dinonaktifkan karena masih memiliki mahasiswa aktif.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        prodi.soft_delete()
        return Response({'detail': 'Program studi berhasil dinonaktifkan.'}, status=status.HTTP_200_OK)