from django.urls import path
from apps.accounts.views import (
    LoginView,
    MeView,
    RefreshTokenView,
    AdminUserListCreateView,
    AdminUserDetailUpdateView,
    AdminUserRoleManageView,
    AdminMetaOptionsView,
    AdminFakultasListCreateView,
    AdminFakultasDetailView,
    AdminProdiListCreateView,
    AdminProdiDetailView,
)

urlpatterns = [
    path('login/', LoginView.as_view(), name='auth-login'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('refresh/', RefreshTokenView.as_view(), name='auth-refresh'),
    path('admin/users/', AdminUserListCreateView.as_view(), name='admin-users'),
    path('admin/users/<int:user_id>/', AdminUserDetailUpdateView.as_view(), name='admin-user-detail'),
    path('admin/users/<int:user_id>/roles/', AdminUserRoleManageView.as_view(), name='admin-user-roles'),
    path('admin/meta/', AdminMetaOptionsView.as_view(), name='admin-meta'),
    path('admin/fakultas/', AdminFakultasListCreateView.as_view(), name='admin-fakultas'),
    path('admin/fakultas/<int:pk>/', AdminFakultasDetailView.as_view(), name='admin-fakultas-detail'),
    path('admin/prodi/', AdminProdiListCreateView.as_view(), name='admin-prodi'),
    path('admin/prodi/<int:pk>/', AdminProdiDetailView.as_view(), name='admin-prodi-detail'),
]