from sklearn.neighbors import KNeighborsClassifier
import numpy as np
import pickle
import os

class KNNClassifier:
    def __init__(self, n_neighbors=5, weights='distance'):
        self.knn = KNeighborsClassifier(n_neighbors=n_neighbors, weights=weights, metric='euclidean')
        self.model_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'models', 'knn_model.pkl')
        self.trained = False
        
        # Tạo thư mục models nếu chưa tồn tại
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        
        # Tải mô hình nếu đã tồn tại
        if os.path.exists(self.model_path):
            try:
                self.load_model()
                self.trained = True
            except:
                print("Không thể tải mô hình, sẽ huấn luyện lại.")
                self.trained = False
    
    def train(self, face_encodings, labels):
        """
        Huấn luyện mô hình KNN với các vector đặc trưng và nhãn tương ứng
        
        :param face_encodings: List các vector đặc trưng khuôn mặt
        :param labels: List các ID tương ứng với mỗi vector
        """
        if len(face_encodings) == 0:
            return False
            
        # Chuyển đổi sang numpy array
        X = np.array(face_encodings)
        y = np.array(labels)
        
        # Huấn luyện mô hình
        self.knn.fit(X, y)
        self.trained = True
        
        # Lưu mô hình
        self.save_model()
        
        return True
    
    def predict(self, face_encoding, threshold=0.6):
        """
        Dự đoán nhãn cho một vector đặc trưng khuôn mặt
        
        :param face_encoding: Vector đặc trưng khuôn mặt
        :param threshold: Ngưỡng khoảng cách để chấp nhận dự đoán
        :return: Nhãn dự đoán và độ tin cậy
        """
        if not self.trained:
            return None, 0
            
        # Dự đoán
        face_encoding = np.array(face_encoding).reshape(1, -1)
        nearest_distances = self.knn.kneighbors(face_encoding, n_neighbors=1)
        
        # Khoảng cách đến điểm gần nhất
        distance = nearest_distances[0][0][0]
        
        # Độ tin cậy (1 - khoảng cách chuẩn hóa)
        confidence = max(0, 1 - distance / threshold)
        
        # Nếu độ tin cậy không đủ, trả về Không xác định
        if confidence < 0.5:
            return None, confidence
        
        # Lấy nhãn dự đoán
        prediction = self.knn.predict(face_encoding)[0]
        
        return prediction, confidence
    
    def save_model(self):
        """Lưu mô hình KNN"""
        with open(self.model_path, 'wb') as f:
            pickle.dump(self.knn, f)
    
    def load_model(self):
        """Tải mô hình KNN"""
        with open(self.model_path, 'rb') as f:
            self.knn = pickle.load(f)
        self.trained = True