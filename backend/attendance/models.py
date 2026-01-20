from django.db import models
from django.utils import timezone

class CauHinh(models.Model):
    tenLop = models.CharField(max_length=50, default='25TH01')
    tenMonHoc = models.CharField(max_length=100, default='Kỹ thuật phân tích yêu cầu')
    giangVien = models.CharField(max_length=100, default='Huỳnh Quang Đức')
    thoiGianBatDau = models.TimeField(default="07:00:00")
    thoiGianKetThuc = models.TimeField(default="11:30:00")
    buoiHoc = models.IntegerField(unique=True, editable=False, default=0)

    class Meta:
        db_table = 'CauHinh'

    def save(self, *args, **kwargs):
        if not self.id:  # Chỉ gán buoiHoc khi tạo mới
            last_cau_hinh = CauHinh.objects.order_by('-buoiHoc').first()
            self.buoiHoc = (last_cau_hinh.buoiHoc + 1) if last_cau_hinh else 1
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Cấu hình {self.tenLop} - {self.tenMonHoc} - Buổi {self.buoiHoc}"
    
class DiemDanh(models.Model):
    ngay = models.DateField(default=timezone.now)  # Bỏ unique=True
    cauHinh = models.ForeignKey(CauHinh, on_delete=models.CASCADE, null=True)
    
    class Meta:
        db_table = 'DiemDanh'
        # Thêm ràng buộc để cặp (ngày, buổi học) là duy nhất
        unique_together = ('ngay', 'cauHinh')

    def __str__(self):
        return f"Điểm danh ngày {self.ngay} - Buổi {self.cauHinh.buoiHoc if self.cauHinh else 'N/A'}"
    
class ChiTietDiemDanh(models.Model):
    diemDanh = models.ForeignKey(DiemDanh, on_delete=models.CASCADE, related_name='chi_tiet')
    sinhVien = models.ForeignKey('face.SinhVien', on_delete=models.CASCADE)
    trangThai = models.CharField(max_length=20, default='có mặt')
    thoiGianDiemDanh = models.DateTimeField(auto_now_add=True)
    doTinCayNhanDien = models.FloatField(default=0.0)

    class Meta:
        db_table = 'ChiTietDiemDanh'

    def __str__(self):
        return f"{self.sinhVien.hoTen} - {self.trangThai}"