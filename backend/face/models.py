from django.db import models
import json

class SinhVien(models.Model):
    maSinhVien = models.CharField(max_length=10, unique=True)
    hoTen = models.CharField(max_length=100)
    ngayTao = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'SinhVien'
    
    def __str__(self):
        return f"{self.maSinhVien} - {self.hoTen}"

class DuLieuKhuonMat(models.Model):
    sinhVien = models.ForeignKey(SinhVien, on_delete=models.CASCADE, related_name="khuon_mat")
    vectorKhuonMat = models.TextField()  # JSON text field cho vector đặc trưng
    anhKhuonMat = models.TextField()  # Base64 encoded image
    trangThai = models.BooleanField(default=True)
    ngayTao = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'DuLieuKhuonMat'
    
    def __str__(self):
        return f"Khuôn mặt của {self.sinhVien.hoTen}"
    
    # Phương thức để lưu và truy xuất vector đặc trưng
    def set_vector(self, vector):
        self.vectorKhuonMat = json.dumps(vector)
    
    def get_vector(self):
        return json.loads(self.vectorKhuonMat)