import os
import openpyxl
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import DiemDanh, ChiTietDiemDanh, CauHinh
from .serializers import DiemDanhSerializer, DiemDanhListSerializer, CauHinhSerializer
from face.models import SinhVien
from django.utils import timezone
from django.db import transaction
from datetime import datetime, time
import logging
from pathlib import Path
from django.conf import settings

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

class DiemDanhViewSet(viewsets.ModelViewSet):
    queryset = DiemDanh.objects.all()
    serializer_class = DiemDanhSerializer
    
    def get_serializer_class(self):
        return DiemDanhSerializer
    
    def list(self, request, *args, **kwargs):
        ngay = request.query_params.get('ngay', None)
        if ngay:
            try:
                ngay_date = datetime.strptime(ngay, '%Y-%m-%d').date()
                queryset = self.get_queryset().filter(ngay__lte=ngay_date)
                serializer = self.get_serializer(queryset, many=True)
                return Response(serializer.data)
            except ValueError:
                logger.error(f"Định dạng ngày không hợp lệ: {ngay}")
                return Response({"error": "Định dạng ngày không hợp lệ"}, status=status.HTTP_400_BAD_REQUEST)
        return super().list(request, *args, **kwargs)
    
    @action(detail=False, methods=['post'])
    def diem_danh_sinh_vien(self, request):
        try:
            sinh_vien_id = request.data.get('sinhVien')
            do_tin_cay = request.data.get('doTinCay', 0.0)
            
            logger.info(f"Dữ liệu nhận được: sinhVien={sinh_vien_id}, doTinCay={do_tin_cay}")
            
            if not sinh_vien_id:
                logger.error("Thiếu sinhVien trong request")
                return Response({"error": "Thiếu sinhVien trong request"}, status=status.HTTP_400_BAD_REQUEST)
            
            try:
                do_tin_cay = float(do_tin_cay)
            except (ValueError, TypeError):
                logger.error(f"doTinCay không hợp lệ: {do_tin_cay}")
                return Response({"error": "doTinCay không hợp lệ"}, status=status.HTTP_400_BAD_REQUEST)
            
            try:
                sinh_vien = SinhVien.objects.get(id=sinh_vien_id)
            except SinhVien.DoesNotExist:
                logger.error(f"Sinh viên không tồn tại: {sinh_vien_id}")
                return Response({"error": "Sinh viên không tồn tại"}, status=status.HTTP_404_NOT_FOUND)
            
            now = timezone.localtime(timezone.now())
            current_time = now.time()
            today = now.date()
            
            cau_hinh = CauHinh.objects.filter(
                thoiGianBatDau__lte=current_time,
                thoiGianKetThuc__gte=current_time
            ).order_by('buoiHoc').last()
            
            if not cau_hinh:
                logger.warning("Không tìm thấy cấu hình điểm danh phù hợp với thời gian hiện tại")
                return Response({"error": "Không tìm thấy cấu hình điểm danh phù hợp"}, status=status.HTTP_400_BAD_REQUEST)
            
            logger.info(f"Thời gian hiện tại: {current_time}, múi giờ: {timezone.get_current_timezone()}")
            logger.info(f"thoiGianBatDau: {cau_hinh.thoiGianBatDau}, thoiGianKetThuc: {cau_hinh.thoiGianKetThuc}")
            
            with transaction.atomic():
                # Tìm hoặc tạo bản ghi DiemDanh cho ngày hiện tại và buổi học hiện tại
                diem_danh, created = DiemDanh.objects.get_or_create(
                    ngay=today, 
                    cauHinh=cau_hinh
                )
                
                if created:
                    logger.info(f"Tạo phiên điểm danh mới: {diem_danh.id}, Buổi: {cau_hinh.buoiHoc}")
                
                chi_tiet = ChiTietDiemDanh.objects.filter(diemDanh=diem_danh, sinhVien=sinh_vien).first()
                
                if not chi_tiet:
                    trang_thai = 'có mặt'
                    if current_time > cau_hinh.thoiGianBatDau:
                        bat_dau = datetime.combine(today, cau_hinh.thoiGianBatDau)
                        thoi_gian_tre = now - timezone.make_aware(bat_dau)
                        if thoi_gian_tre.total_seconds() > 15 * 60:
                            trang_thai = 'trễ'
                    
                    chi_tiet = ChiTietDiemDanh.objects.create(
                        diemDanh=diem_danh,
                        sinhVien=sinh_vien,
                        trangThai=trang_thai,
                        doTinCayNhanDien=do_tin_cay
                    )
                    
                    logger.info(f"Điểm danh thành công: {sinh_vien.hoTen}, trạng thái: {trang_thai}")
                    
                    return Response({
                        "message": f"Điểm danh thành công cho sinh viên {sinh_vien.hoTen}",
                        "trangThai": trang_thai,
                        "thoiGian": chi_tiet.thoiGianDiemDanh.isoformat()
                    })
                else:
                    logger.info(f"Sinh viên đã được điểm danh: {sinh_vien.hoTen}")
                    return Response({
                        "message": f"Sinh viên {sinh_vien.hoTen} đã được điểm danh trước đó",
                        "trangThai": chi_tiet.trangThai,
                        "thoiGian": chi_tiet.thoiGianDiemDanh.isoformat()
                    })
                   
        except ValueError as e:
            logger.error(f"ValueError: {str(e)}")
            return Response({"error": "Dữ liệu không hợp lệ"}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            logger.error(f"Lỗi hệ thống: {str(e)}")
            return Response({"error": "Lỗi hệ thống"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=False, methods=['delete'], url_path='reset')
    def reset_attendance(self, request):
        try:
            ngay = request.query_params.get('ngay')
            if not ngay:
                logger.error("Thiếu tham số ngày trong request")
                return Response({"error": "Thiếu tham số ngày"}, status=status.HTTP_400_BAD_REQUEST)
            
            now = timezone.localtime(timezone.now())
            current_time = now.time()
            cau_hinh = CauHinh.objects.filter(
                thoiGianBatDau__lte=current_time,
                thoiGianKetThuc__gte=current_time
            ).order_by('buoiHoc').last()
            
            if not cau_hinh:
                logger.warning("Không tìm thấy cấu hình điểm danh phù hợp với thời gian hiện tại")
                return Response({"error": "Không tìm thấy cấu hình điểm danh phù hợp"}, status=status.HTTP_400_BAD_REQUEST)
            
            with transaction.atomic():
                # Chỉ xóa chi tiết điểm danh của buổi hiện tại, không xóa buổi cũ
                diem_danh = DiemDanh.objects.filter(ngay=ngay, cauHinh=cau_hinh).first()
                if diem_danh:
                    ChiTietDiemDanh.objects.filter(diemDanh=diem_danh).delete()
                    logger.info(f"Đã reset dữ liệu điểm danh buổi {cau_hinh.buoiHoc} ngày {ngay}")
                else:
                    logger.info(f"Không có dữ liệu điểm danh buổi {cau_hinh.buoiHoc} ngày {ngay} để reset")
            
            return Response({"message": f"Đã reset dữ liệu điểm danh buổi {cau_hinh.buoiHoc}"}, status=status.HTTP_200_OK)
        except Exception as e:
            logger.error(f"Lỗi khi reset dữ liệu điểm danh: {str(e)}")
            return Response({"error": "Lỗi khi reset dữ liệu điểm danh"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    @action(detail=False, methods=['get'], url_path='students-from-excel')
    def students_from_excel(self, request):
        try:
            file_path = Path(settings.BASE_DIR) / 'excel' / 'attendance_template.xlsx'
            if not os.path.exists(file_path):
                logger.error("File attendance_template.xlsx không tồn tại")
                return Response({"error": "File attendance_template.xlsx không tồn tại"}, status=status.HTTP_400_BAD_REQUEST)

            workbook = openpyxl.load_workbook(file_path)
            sheet = workbook.active
            students = []

            for row in sheet.iter_rows(min_row=2, values_only=True):
                ma_sinh_vien, ho_ten, ma_lop = row[1], row[2], row[3]
                if ma_sinh_vien and ho_ten:
                    sinh_vien, created = SinhVien.objects.get_or_create(
                        maSinhVien=ma_sinh_vien,
                        defaults={'hoTen': ho_ten}
                    )
                    students.append({
                        'maSinhVien': sinh_vien.maSinhVien,
                        'hoTen': sinh_vien.hoTen,
                        'id': sinh_vien.id
                    })

            logger.info(f"Đã tải {len(students)} sinh viên từ file Excel")
            return Response(students, status=status.HTTP_200_OK)

        except Exception as e:
            logger.error(f"Lỗi khi đọc file Excel: {str(e)}")
            return Response({"error": "Lỗi khi đọc file Excel"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
class CauHinhViewSet(viewsets.ModelViewSet):
    queryset = CauHinh.objects.all()
    serializer_class = CauHinhSerializer