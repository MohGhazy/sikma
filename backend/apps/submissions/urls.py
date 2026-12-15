from django.urls import path
from apps.submissions.views import (
    PengajuanListCreateView,
    PengajuanResubmitView,
    PengajuanValidasiView,
    DashboardMahasiswaView,
)

urlpatterns = [
    path('pengajuan/', PengajuanListCreateView.as_view(), name='pengajuan-list-create'),
    path('pengajuan/<int:pk>/resubmit/', PengajuanResubmitView.as_view(), name='pengajuan-resubmit'),
    path('pengajuan/<int:pk>/validasi/', PengajuanValidasiView.as_view(), name='pengajuan-validasi'),
    path('dashboard/mahasiswa/', DashboardMahasiswaView.as_view(), name='dashboard-mahasiswa'),
]