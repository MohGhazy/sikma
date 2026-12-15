from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, AuthenticationFailed
from apps.accounts.models import User


class SikmaJWTAuthentication(JWTAuthentication):
    """Membaca token JWT dan mengambil user langsung dari tabel `users` SIKMA."""
    def get_user(self, validated_token):
        try:
            user_id = validated_token['user_id']
        except KeyError:
            raise InvalidToken('Token tidak memiliki informasi user_id.')

        try:
            user = User.objects.get(user_id=user_id, status='aktif')
        except User.DoesNotExist:
            raise AuthenticationFailed('Pengguna tidak ditemukan atau tidak aktif.')

        return user