from django.urls import path
from apps.accounts.views import LoginView, MeView, RefreshTokenView, AdminUserListCreateView, AdminUserRoleManageView, AdminMetaOptionsView

urlpatterns = [
    path('login/', LoginView.as_view(), name='auth-login'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('refresh/', RefreshTokenView.as_view(), name='auth-refresh'),
    path('admin/users/', AdminUserListCreateView.as_view(), name='admin-users'),
    path('admin/users/<int:user_id>/roles/', AdminUserRoleManageView.as_view(), name='admin-user-roles'),
    path('admin/meta/', AdminMetaOptionsView.as_view(), name='admin-meta'),
]