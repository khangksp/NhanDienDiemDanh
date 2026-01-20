# face/urls.py

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SinhVienViewSet, DuLieuKhuonMatViewSet

router = DefaultRouter()
router.register(r'sinh-vien', SinhVienViewSet, basename='sinhvien')
router.register(r'du-lieu-khuon-mat', DuLieuKhuonMatViewSet, basename='dulieukhuonmat')

urlpatterns = [
    path('', include(router.urls)),
]