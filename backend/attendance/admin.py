from django.contrib import admin
from .models import DiemDanh, ChiTietDiemDanh, CauHinh

@admin.register(DiemDanh)
class DiemDanhAdmin(admin.ModelAdmin):
    list_display = ('ngay',)  # Hiển thị cột ngày
    search_fields = ('ngay',)  # Tìm kiếm theo ngày
    list_filter = ('ngay',)  # Bộ lọc theo ngày

@admin.register(ChiTietDiemDanh)
class ChiTietDiemDanhAdmin(admin.ModelAdmin):
    list_display = ('diemDanh', 'sinhVien', 'trangThai', 'thoiGianDiemDanh', 'doTinCayNhanDien')  # Các cột hiển thị
    search_fields = ('sinhVien__maSinhVien', 'sinhVien__hoaTen')  # Tìm kiếm theo mã và tên sinh viên
    list_filter = ('trangThai', 'thoiGianDiemDanh')  # Bộ lọc theo trạng thái và thời gian

@admin.register(CauHinh)
class CauHinhAdmin(admin.ModelAdmin):
    # Định nghĩa các trường sẽ hiển thị trong danh sách
    list_display = ('tenLop', 'tenMonHoc', 'giangVien', 'buoiHoc', 'thoiGianBatDau', 'thoiGianKetThuc')
    
    # Định nghĩa form mặc định
    def get_form(self, request, obj=None, **kwargs):
        form = super().get_form(request, obj, **kwargs)
        form.base_fields['tenLop'].initial = '25TH01'       # Giá trị mặc định
        form.base_fields['tenMonHoc'].initial = 'Kỹ thuật phân tích yêu cầu'
        form.base_fields['giangVien'].initial = 'Huỳnh Quang Đức'
        return form
    