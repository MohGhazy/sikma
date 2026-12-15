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
    GET  /api/auth/admin/users/  -> Daftar seluruh pengguna beserta multi-role & scope prodi
    POST /api/auth/admin/users/  -> Tambah pengguna baru + role awal
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def get(self, request):
        include_inactive = request.query_params.get('include_inactive') == 'true'
        qs = User.objects.prefetch_related('user_roles__role', 'user_roles__prodi').order_by('-update_at')
        if not include_inactive:
            qs = qs.filter(status='aktif')
        serializer = UserProfileSerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        nama_lengkap = (request.data.get('nama_lengkap') or '').strip()
        password = request.data.get('password') or 'sikma123'
        role_id = request.data.get('role_id')
        prodi_id = request.data.get('prodi_id') or None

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

        with transaction.atomic():
            user = User(username=username, nama_lengkap=nama_lengkap, password='')
            user.set_password(password)
            user.save()

            if role_id:
                UserRole.objects.create(
                    user=user,
                    role_id=role_id,
                    prodi_id=prodi_id
                )

        return Response(UserProfileSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminUserRoleManageView(APIView):
    """
    POST   /api/auth/admin/users/<user_id>/roles/ -> Tambah jabatan (role + prodi_id) ke user
    DELETE /api/auth/admin/users/<user_id>/roles/ -> Soft delete user_role_id tertentu (via ?user_role_id=...)
    """
    permission_classes = [IsAuthenticated, CanManageUsers]

    def post(self, request, user_id):
        role_id = request.data.get('role_id')
        prodi_id = request.data.get('prodi_id') or None

        if not role_id:
            return Response({'detail': 'role_id wajib diisi.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(user_id=user_id)
        except User.DoesNotExist:
            return Response({'detail': 'Pengguna tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        ur, created = UserRole.all_objects.get_or_create(
            user=user,
            role_id=role_id,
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

        user = User.objects.get(user_id=user_id)
        return Response(UserProfileSerializer(user).data, status=status.HTTP_200_OK)


class AdminMetaOptionsView(APIView):
    """GET /api/auth/admin/meta/ -> Daftar Roles & Prodi untuk dropdown Panel Admin."""
    permission_classes = [IsAuthenticated, CanManageUsers]

    def get(self, request):
        roles = list(Role.objects.filter(status='aktif').values('role_id', 'nama_role'))
        prodi = list(
            Prodi.objects.select_related('fakultas')
            .filter(status='aktif')
            .values('prodi_id', 'kode_prodi', 'nama_prodi', 'fakultas__nama_fakultas')
        )
        return Response({'roles': roles, 'prodi': prodi}, status=status.HTTP_200_OK)