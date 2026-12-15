from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.rubric.views import (
    RubrikSyaratSyncView, TahunAkademikViewSet, JenisDokumenViewSet,
    UnsurViewSet, SubUnsurViewSet, KegiatanViewSet,
    RubrikPoinViewSet, RubrikSyaratDokumenViewSet,
    ClonePedomanView, RubrikOptionsView,
    RubrikSyaratDokumenListView, SemesterListView, KegiatanToggleSemesterView
)

router = DefaultRouter()
router.register(r'tahun-akademik', TahunAkademikViewSet, basename='tahun-akademik')
router.register(r'jenis-dokumen', JenisDokumenViewSet, basename='jenis-dokumen')
router.register(r'unsur', UnsurViewSet, basename='unsur')
router.register(r'sub-unsur', SubUnsurViewSet, basename='sub-unsur')
router.register(r'kegiatan', KegiatanViewSet, basename='kegiatan')
router.register(r'rubrik-poin', RubrikPoinViewSet, basename='rubrik-poin')
router.register(r'syarat-dokumen', RubrikSyaratDokumenViewSet, basename='syarat-dokumen')

urlpatterns = [
    path('', include(router.urls)),
    path('tahun-akademik/<int:pk>/clone/', ClonePedomanView.as_view(), name='clone-pedoman'),
    path('rubrik/options/', RubrikOptionsView.as_view(), name='rubrik-options'),
    path('rubrik/<int:pk>/syarat-dokumen/', RubrikSyaratDokumenListView.as_view(), name='rubrik-syarat'),
    path('semester/', SemesterListView.as_view(), name='semester-list'),
    path('kegiatan/<int:pk>/toggle-semester/', KegiatanToggleSemesterView.as_view(), name='kegiatan-toggle-semester'),
    path('rubrik-poin/<int:pk>/syarat-dokumen/', RubrikSyaratSyncView.as_view(), name='rubrik-poin-syarat-sync'),
]