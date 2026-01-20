from rest_framework import serializers
from .models import SinhVien, DuLieuKhuonMat
import json

class SinhVienSerializer(serializers.ModelSerializer):
    so_luong_khuon_mat = serializers.IntegerField(read_only=True, default=0)
    
    class Meta:
        model = SinhVien
        fields = ['id', 'maSinhVien', 'hoTen', 'ngayTao', 'so_luong_khuon_mat']

class DuLieuKhuonMatSerializer(serializers.ModelSerializer):
    sinhVien = SinhVienSerializer(read_only=True)

    class Meta:
        model = DuLieuKhuonMat
        fields = ['id', 'sinhVien', 'anhKhuonMat', 'vectorKhuonMat', 'trangThai', 'ngayTao']
    
    def create(self, validated_data):
        # Chuyển đổi vectorKhuonMat thành chuỗi JSON trước khi lưu
        if 'vectorKhuonMat' in validated_data and not isinstance(validated_data['vectorKhuonMat'], str):
            validated_data['vectorKhuonMat'] = json.dumps(validated_data['vectorKhuonMat'])
        return super().create(validated_data)