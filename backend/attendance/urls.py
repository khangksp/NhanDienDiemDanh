from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DiemDanhViewSet, CauHinhViewSet

router = DefaultRouter()
router.register(r'diem-danh', DiemDanhViewSet)
router.register(r'cau-hinh', CauHinhViewSet)

urlpatterns = [
    path('', include(router.urls)),
]