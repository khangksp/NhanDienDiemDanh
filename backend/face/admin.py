from django.contrib import admin
from .models import SinhVien, DuLieuKhuonMat

@admin.register(SinhVien)
class SinhVienAdmin(admin.ModelAdmin):
    list_display = ('maSinhVien', 'hoTen', 'ngayTao')  # Các cột hiển thị trong danh sách
    search_fields = ('maSinhVien', 'hoTen')  # Tìm kiếm theo mã sinh viên và họ tên
    list_filter = ('ngayTao',)  # Bộ lọc theo ngày tạo

@admin.register(DuLieuKhuonMat)
class DuLieuKhuonMatAdmin(admin.ModelAdmin):
    list_display = ('sinhVien', 'trangThai', 'ngayTao')  # Các cột hiển thị
    search_fields = ('sinhVien__maSinhVien', 'sinhVien__hoTen')  # Tìm kiếm theo mã và tên sinh viên
    list_filter = ('trangThai', 'ngayTao')  # Bộ lọc theo trạng thái và ngày tạo