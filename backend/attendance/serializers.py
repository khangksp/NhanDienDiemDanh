from rest_framework import serializers
from .models import DiemDanh, ChiTietDiemDanh, CauHinh
from face.models import SinhVien
from face.serializers import SinhVienSerializer

class CauHinhSerializer(serializers.ModelSerializer):
    class Meta:
        model = CauHinh
        fields = ['id', 'tenLop', 'tenMonHoc', 'giangVien', 'buoiHoc', 'thoiGianBatDau', 'thoiGianKetThuc']

class ChiTietDiemDanhSerializer(serializers.ModelSerializer):
    sinhVien = SinhVienSerializer(read_only=True)

    class Meta:
        model = ChiTietDiemDanh
        fields = ['id', 'sinhVien', 'trangThai', 'thoiGianDiemDanh', 'doTinCayNhanDien']

class DiemDanhSerializer(serializers.ModelSerializer):
    chi_tiet = ChiTietDiemDanhSerializer(many=True, read_only=True)
    cauHinh = CauHinhSerializer(read_only=True)  # Thêm thông tin cauHinh
    
    class Meta:
        model = DiemDanh
        fields = ['id', 'ngay', 'cauHinh', 'chi_tiet']

class DiemDanhListSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiemDanh
        fields = ['id', 'ngay']