import base64
import cv2
import numpy as np
import json
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Count
from .models import SinhVien, DuLieuKhuonMat
from .serializers import SinhVienSerializer, DuLieuKhuonMatSerializer
from .ai_models.face_dectect import FaceDetector
from .ai_models.face_encoder import FaceEncoder
from sklearn.neighbors import KNeighborsClassifier

# Cấu hình logging
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

# --- ModelSingleton (Đã dọn dẹp) ---
# Chỉ sử dụng một pattern __new__ duy nhất để quản lý tất cả mô hình
class ModelSingleton:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            logger.info("Initializing ModelSingleton...")
            cls._instance = super(ModelSingleton, cls).__new__(cls)
            
            # Khởi tạo tất cả mô hình và thuộc tính tại đây
            cls._instance.detector = FaceDetector()
            cls._instance.encoder = FaceEncoder()
            cls._instance.knn = KNeighborsClassifier(n_neighbors=1, metric='cosine')
            
            # Đây là cờ (flag) duy nhất để kiểm tra, thay cho _knn_trained
            cls._instance.knn_updated = False 
            
            # Chủ động tải model FaceNet ngay lập tức (Giữ nguyên)
            try:
                cls._instance.encoder.load_model() 
                logger.info("ModelSingleton: FaceNet model pre-loaded successfully.")
            except Exception as e:
                logger.error(f"ModelSingleton: Failed to pre-load FaceNet model: {e}")
            
        return cls._instance

# --- ViewSet cho SinhVien ---
# (Không thay đổi)
class SinhVienViewSet(viewsets.ModelViewSet):
    queryset = SinhVien.objects.all()
    serializer_class = SinhVienSerializer
    
    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset().annotate(so_luong_khuon_mat=Count('khuon_mat'))
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

# --- ViewSet cho DuLieuKhuonMat ---
# (Cập nhật để dùng instance của ModelSingleton)
class DuLieuKhuonMatViewSet(viewsets.ModelViewSet):
    queryset = DuLieuKhuonMat.objects.all()
    serializer_class = DuLieuKhuonMatSerializer
    
    def create(self, request, *args, **kwargs):
        # Lấy instance của singleton
        model_service = ModelSingleton()
        
        data = request.data.copy()
        
        # Lấy sinh viên từ ID
        sinh_vien_id = data.get('sinhVien')
        try:
            sinh_vien = SinhVien.objects.get(id=sinh_vien_id)
        except SinhVien.DoesNotExist:
            logger.error(f"Sinh viên không tồn tại: {sinh_vien_id}")
            return Response({"error": "Sinh viên không tồn tại"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Xử lý ảnh khuôn mặt từ base64
        try:
            image_data = data.get('anhKhuonMat')
            if not image_data:
                logger.error("Thiếu dữ liệu ảnh trong request")
                return Response({"error": "Thiếu dữ liệu ảnh"}, status=status.HTTP_400_BAD_REQUEST)
                
            if 'data:image' in image_data:
                image_data = image_data.split(',')[1]
                
            # Decode ảnh
            image_bytes = base64.b64decode(image_data)
            nparr = np.frombuffer(image_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            # Phát hiện khuôn mặt (dùng instance)
            faces = model_service.detector.detect(img)
            if faces is None or len(faces) == 0:
                logger.warning("Không phát hiện khuôn mặt trong ảnh")
                return Response({"error": "Không phát hiện khuôn mặt"}, status=status.HTTP_400_BAD_REQUEST)
            
            # Lấy khuôn mặt đầu tiên
            x, y, w, h = faces[0]
            face_img = img[y:y+h, x:x+w]
            
            # Trích xuất đặc trưng khuôn mặt (dùng instance)
            face_encoding = model_service.encoder.encode(face_img)
            if face_encoding is None:
                logger.error("Không thể trích xuất đặc trưng khuôn mặt")
                return Response({"error": "Không thể trích xuất đặc trưng khuôn mặt"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
            # Lưu dữ liệu khuôn mặt
            face_data = DuLieuKhuonMat(
                sinhVien=sinh_vien,
                vectorKhuonMat=json.dumps(face_encoding.tolist()),
                anhKhuonMat=data.get('anhKhuonMat'),
                trangThai=True
            )
            face_data.save()
            
            logger.info(f"Đã lưu dữ liệu khuôn mặt cho sinh viên: {sinh_vien.hoTen} (ID: {sinh_vien.id})")
            
            # Cập nhật mô hình KNN
            update_knn_model()
            
            serializer = self.get_serializer(face_data)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            logger.error(f"Lỗi khi lưu dữ liệu khuôn mặt: {str(e)}")
            return Response({"error": "Lỗi xử lý ảnh khuôn mặt"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=False, methods=['post'], url_path='nhan-dien')
    def recognize(self, request):
        logger.info("RECOGNIZE API CALLED")
        
        # Lấy instance của singleton
        model_service = ModelSingleton()
        
        try:
            # === PHẦN SỬA LỖI _knn_trained ===
            # Kiểm tra cờ (flag) trên instance
            if not model_service.knn_updated:
                logger.info("KNN model not updated, calling update_knn_model")
                update_knn_model()
                # Kiểm tra lại sau khi update
                if not model_service.knn_updated:
                    logger.warning("Still not trained after update_knn_model (No data?)")
                    return Response({"error": "Chưa có dữ liệu khuôn mặt để nhận diện"}, status=status.HTTP_400_BAD_REQUEST)
            
            # Lấy ảnh từ request
            image_data = request.data.get('image')
            if not image_data:
                # Thử tìm key khác nếu không thấy
                for key in request.data.keys():
                    if 'image' in key.lower() or 'anh' in key.lower():
                        image_data = request.data.get(key)
                        break
                        
            if not image_data:
                logger.error("Thiếu dữ liệu ảnh trong request")
                return Response({"error": "Thiếu dữ liệu ảnh"}, status=status.HTTP_400_BAD_REQUEST)
            
            if 'data:image' in image_data:
                image_data = image_data.split(',')[1]
                
            # Decode ảnh
            try:
                image_bytes = base64.b64decode(image_data)
                nparr = np.frombuffer(image_bytes, np.uint8)
                img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                
                if img is None:
                    logger.error("Không thể giải mã ảnh")
                    return Response({"error": "Không thể giải mã ảnh"}, status=status.HTTP_400_BAD_REQUEST)
            except Exception as e:
                logger.error(f"Lỗi giải mã ảnh: {str(e)}")
                return Response({"error": "Lỗi giải mã ảnh"}, status=status.HTTP_400_BAD_REQUEST)
            
            # Phát hiện khuôn mặt (dùng instance)
            faces = model_service.detector.detect(img)
            if faces is None or len(faces) == 0:
                logger.warning("Không phát hiện khuôn mặt trong ảnh")
                return Response({"error": "Không phát hiện khuôn mặt"}, status=status.HTTP_400_BAD_REQUEST)
            
            # Lấy khuôn mặt đầu tiên
            x, y, w, h = faces[0]
            if x < 0 or y < 0 or w <= 0 or h <= 0 or x+w > img.shape[1] or y+h > img.shape[0]:
                logger.error("Tọa độ khuôn mặt không hợp lệ")
                return Response({"error": "Tọa độ khuôn mặt không hợp lệ"}, status=status.HTTP_400_BAD_REQUEST)
                
            face_img = img[y:y+h, x:x+w]
            
            # Trích xuất đặc trưng (dùng instance)
            face_encoding = model_service.encoder.encode(face_img)
            if face_encoding is None:
                logger.error("Không thể trích xuất đặc trưng khuôn mặt")
                return Response({"error": "Không thể trích xuất đặc trưng khuôn mặt"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
            # Nhận diện khuôn mặt
            sinh_vien_id, confidence = predict_face(face_encoding)
            if sinh_vien_id is None:
                logger.info("Không nhận diện được khuôn mặt")
                return Response({"recognized": False, "message": "Không nhận diện được khuôn mặt"})
            
            # Lấy thông tin sinh viên
            try:
                sinh_vien = SinhVien.objects.get(id=sinh_vien_id)
                logger.info(f"Nhận diện thành công: {sinh_vien.hoTen} (ID: {sinh_vien.id})")
                
                return Response({
                    "recognized": True,
                    "sinhVien": SinhVienSerializer(sinh_vien).data,
                    "confidence": confidence
                })
            except SinhVien.DoesNotExist:
                logger.error(f"Sinh viên không tồn tại: ID {sinh_vien_id}")
                return Response({"error": "Sinh viên không tồn tại trong hệ thống"}, status=status.HTTP_404_NOT_FOUND)
                    
        except Exception as e:
            logger.error(f"Lỗi trong quá trình nhận diện: {str(e)}")
            return Response({"error": "Lỗi hệ thống trong quá trình nhận diện"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=False, methods=['get'], url_path='sinh-vien/(?P<sinh_vien_id>[^/.]+)')
    def get_by_student(self, request, sinh_vien_id=None):
        """Lấy tất cả dữ liệu khuôn mặt của một sinh viên"""
        try:
            data = DuLieuKhuonMat.objects.filter(sinhVien_id=sinh_vien_id, trangThai=True)
            serializer = self.get_serializer(data, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Lỗi khi lấy dữ liệu khuôn mặt cho sinh viên {sinh_vien_id}: {str(e)}")
            return Response({"error": "Lỗi khi lấy dữ liệu khuôn mặt"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# --- Hàm Huấn luyện KNN ---
# (Cập nhật để dùng instance của ModelSingleton)
def update_knn_model():
    """Huấn luyện lại mô hình KNN với dữ liệu từ cơ sở dữ liệu"""
    # Lấy instance của singleton
    model_service = ModelSingleton()
    knn_classifier = model_service.knn # Lấy model KNN từ instance
    
    logger.info("UPDATE KNN MODEL CALLED")
    
    try:
        face_data = DuLieuKhuonMat.objects.filter(trangThai=True)
        if not face_data.exists():
            logger.warning("Không có dữ liệu khuôn mặt để huấn luyện")
            model_service.knn_updated = False # Cập nhật cờ (flag) trên instance
            return
        
        encodings = []
        labels = []
        
        for data in face_data:
            try:
                vector = json.loads(data.vectorKhuonMat)
                encodings.append(vector)
                labels.append(data.sinhVien.id)
            except Exception as e:
                logger.error(f"Lỗi khi xử lý vector khuôn mặt: {str(e)}")
                continue
        
        if not encodings:
            logger.warning("Không có vector hợp lệ để huấn luyện")
            model_service.knn_updated = False # Cập nhật cờ (flag) trên instance
            return
        
        try:
            knn_classifier.fit(encodings, labels)
            model_service.knn_updated = True # Cập nhật cờ (flag) trên instance
            logger.info(f"KNN huấn luyện thành công với {len(encodings)} mẫu cho {len(set(labels))} sinh viên")
        except Exception as e:
            logger.error(f"Lỗi trong quá trình huấn luyện KNN: {str(e)}")
            model_service.knn_updated = False # Cập nhật cờ (flag) trên instance
            
    except Exception as e:
        logger.error(f"Lỗi trong update_knn_model: {str(e)}")
        model_service.knn_updated = False # Cập nhật cờ (flag) trên instance

# --- Hàm Dự đoán ---
# (Cập nhật để dùng instance của ModelSingleton)
def predict_face(face_encoding, threshold=0.6):
    """Dự đoán nhãn cho một vector đặc trưng khuôn mặt"""
    # Lấy instance của singleton
    model_service = ModelSingleton()
    
    logger.info("PREDICT FACE CALLED")
    
    if not model_service.knn_updated: # Kiểm tra cờ (flag) trên instance
        logger.warning("KNN model chưa được huấn luyện")
        return None, 0
    
    # Lấy model KNN từ instance
    knn_classifier = model_service.knn
    face_encoding = np.array(face_encoding).reshape(1, -1)
    
    try:
        nearest_distances = knn_classifier.kneighbors(face_encoding, n_neighbors=1)
        distance = nearest_distances[0][0][0]
        
        # Khoảng cách Cosine: 0 = giống hệt, 1 = khác biệt.
        # Ngưỡng 0.6 là khá lỏng lẻo. 
        # (1 - distance) sẽ là độ tương đồng
        confidence = max(0, 1 - distance) 
        
        # Ngưỡng (threshold) 0.8 này là độ tin cậy tự tính (confidence)
        if confidence < 0.8:
            logger.info(f"Nhận diện thất bại: Độ tin cậy {confidence:.2f} < 0.8")
            return None, confidence
        
        prediction = knn_classifier.predict(face_encoding)[0]
        logger.info(f"Nhận diện thành công: Sinh viên ID {prediction}, độ tin cậy {confidence:.2f}")
        return prediction, confidence
        
    except Exception as e:
        logger.error(f"Lỗi trong predict_face: {str(e)}")
        return None, 0