from rest_framework import serializers
from apps.accounts.models import User, UserRole
from apps.academic.models import Mahasiswa
from apps.accounts.rbac import get_permissions_for_role

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)


class UserRoleSerializer(serializers.ModelSerializer):
    role_name = serializers.CharField(source='role.nama_role', read_only=True)
    prodi_id = serializers.IntegerField(source='prodi.prodi_id', read_only=True, allow_null=True)
    kode_prodi = serializers.CharField(source='prodi.kode_prodi', read_only=True, allow_null=True)
    nama_prodi = serializers.CharField(source='prodi.nama_prodi', read_only=True, allow_null=True)
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = UserRole
        fields = ['user_role_id', 'role_name', 'prodi_id', 'kode_prodi', 'nama_prodi', 'permissions']

    def get_permissions(self, obj):
        return get_permissions_for_role(obj.role.nama_role)


class UserProfileSerializer(serializers.ModelSerializer):
    roles = serializers.SerializerMethodField()
    mahasiswa_info = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['user_id', 'username', 'nama_lengkap', 'status', 'roles', 'mahasiswa_info']

    def get_roles(self, obj):
        active_roles = obj.user_roles.select_related('role', 'prodi').filter(
            status='aktif',
            is_on_delete=False
        )
        return UserRoleSerializer(active_roles, many=True).data

    def get_mahasiswa_info(self, obj):
        try:
            mhs = Mahasiswa.objects.select_related(
                'prodi', 'prodi__fakultas', 'tahun_akademik', 'dpa_user'
            ).get(user=obj, status='aktif')
            return {
                'nim': mhs.nim,
                'prodi_id': mhs.prodi.prodi_id,
                'kode_prodi': mhs.prodi.kode_prodi,
                'nama_prodi': mhs.prodi.nama_prodi,
                'fakultas': mhs.prodi.fakultas.nama_fakultas,
                'tahun_akademik_id': mhs.tahun_akademik.tahun_akademik_id,
                'kode_tahun_akademik': mhs.tahun_akademik.kode_tahun_akademik,
                'tahun_angkatan': mhs.tahun_akademik.tahun_angkatan,
                'minimal_poin_kkn': float(mhs.tahun_akademik.minimal_poin_kkn),
                'dpa': {
                    'user_id': mhs.dpa_user.user_id,
                    'username': mhs.dpa_user.username,
                    'nama_lengkap': mhs.dpa_user.nama_lengkap,
                }
            }
        except Mahasiswa.DoesNotExist:
            return None