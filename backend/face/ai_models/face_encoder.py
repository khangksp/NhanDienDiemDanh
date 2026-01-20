import torch
import cv2
import torchvision.transforms as transforms  # Sử dụng này thay vì torch.nn
import numpy as np
from PIL import Image
from facenet_pytorch import InceptionResnetV1
import logging

logger = logging.getLogger(__name__)

class FaceEncoder:
    """
    Sử dụng mô hình InceptionResnetV1 (FaceNet) từ thư viện facenet-pytorch
    để trích xuất đặc trưng khuôn mặt.
    """
    def __init__(self, use_pytorch=True):
        logger.debug("Initializing FaceEncoder")
        self.use_pytorch = use_pytorch
        self.model = None  # Chưa tải mô hình
        
        # Định nghĩa các phép biến đổi
        self.transform = transforms.Compose([
            transforms.Resize((160, 160)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5])
        ])
    
    def load_model(self):
        """Tải mô hình FaceNet khi cần"""
        if self.model is None:
            logger.debug("Loading FaceNet model (lazy loading)")
            self.model = InceptionResnetV1(pretrained='vggface2').eval()

            # KIỂM TRA QUAN TRỌNG NGAY TẠI ĐÂY
            if torch.cuda.is_available():
                self.model = self.model.cuda()
                logger.info("FaceNet model is using CUDA (GPU)") # <-- Thêm dòng này
            else:
                logger.warning("FaceNet model is using CPU")
    
    def encode(self, face_img):
        """
        Trích xuất đặc trưng khuôn mặt sử dụng FaceNet
        
        :param face_img: Ảnh khuôn mặt đã cắt (BGR format từ OpenCV)
        :return: Vector đặc trưng 512 chiều
        """
        logger.debug("=== FACE ENCODER CALLED ===")
        logger.debug(f"Input face image shape: {face_img.shape if face_img is not None else 'None'}")
        
        try:
            # Tải mô hình khi cần
            self.load_model()
            
            # Phần còn lại không thay đổi
            rgb_img = cv2.cvtColor(face_img, cv2.COLOR_BGR2RGB)
            pil_img = Image.fromarray(rgb_img)
            
            face_tensor = self.transform(pil_img).unsqueeze(0)
            
            if torch.cuda.is_available():
                face_tensor = face_tensor.cuda()
            
            with torch.no_grad():
                embedding = self.model(face_tensor)
            
            embedding = embedding.squeeze().cpu().numpy()
            embedding_norm = np.linalg.norm(embedding)
            embedding = embedding / embedding_norm
            
            return embedding
            
        except Exception as e:
            logger.error(f"Error extracting face features: {str(e)}")
            import traceback
            logger.error(traceback.format_exc())
            return None