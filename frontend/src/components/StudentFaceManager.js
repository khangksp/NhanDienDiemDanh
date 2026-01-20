import React, { useState, useRef, useEffect } from 'react';
import Webcam from 'react-webcam';
import api from '../services/api';

const StudentFaceManager = ({ studentId, studentName }) => {
  const [faces, setFaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  
  const webcamRef = useRef(null);
  
  const videoConstraints = {
    width: 640,
    height: 480,
    facingMode: "user"
  };
  
  useEffect(() => {
    if (studentId) {
      fetchFaces();
    }
  }, [studentId]);
  
  const fetchFaces = async () => {
    try {
      setLoading(true);
      console.log(`Fetching faces for student ID: ${studentId}`);
      
      const response = await api.get(`/api/du-lieu-khuon-mat/sinh-vien/${studentId}/`);
      console.log("Face data:", response.data);
      setFaces(response.data);
    } catch (error) {
      console.error('Error fetching faces:', error);
      showMessage('Không thể tải dữ liệu khuôn mặt.', 'danger');
    } finally {
      setLoading(false);
    }
  };
  
  const showMessage = (text, type) => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => {
      setMessage('');
    }, 5000);
  };
  
  const captureImage = async () => {
    if (!webcamRef.current) return;
    
    try {
      const imageSrc = webcamRef.current.getScreenshot();
      if (!imageSrc) {
        showMessage('Không thể truy cập webcam.', 'danger');
        return;
      }
      
      console.log("Capturing new face image for student ID:", studentId);
      
      const response = await api.post('/api/du-lieu-khuon-mat/', {
        sinhVien: studentId,
        anhKhuonMat: imageSrc
      });
      
      setFaces([...faces, response.data]);
      showMessage('Đã thêm khuôn mặt mới thành công!', 'success');
    } catch (error) {
      console.error('Error capturing face:', error);
      if (error.response && error.response.data.error === 'Không phát hiện khuôn mặt') {
        showMessage('Không phát hiện khuôn mặt trong ảnh. Vui lòng thử lại.', 'warning');
      } else {
        showMessage('Có lỗi xảy ra khi lưu khuôn mặt.', 'danger');
      }
    }
  };
  
  const deleteFace = async (faceId) => {
    try {
      console.log("Deleting face ID:", faceId);
      
      await api.delete(`/api/du-lieu-khuon-mat/${faceId}/`);
      setFaces(faces.filter(face => face.id !== faceId));
      showMessage('Đã xóa khuôn mặt thành công!', 'success');
    } catch (error) {
      console.error('Error deleting face:', error);
      showMessage('Có lỗi xảy ra khi xóa khuôn mặt.', 'danger');
    }
  };
  
  return (
    <div>
      <h3 className="mb-4">
        Quản lý khuôn mặt - {studentName}
        <small className="text-muted ms-2">({faces.length} ảnh)</small>
      </h3>
      
      {message && (
        <div className={`alert alert-${messageType}`} role="alert">
          {message}
        </div>
      )}
      
      <div className="row">
        <div className="col-md-6">
          <div className="card mb-4">
            <div className="card-header">
              <h5 className="mb-0">Chụp ảnh khuôn mặt mới</h5>
            </div>
            <div className="card-body">
              <div className="webcam-container text-center mb-3">
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  videoConstraints={videoConstraints}
                  className="img-fluid rounded border"
                />
              </div>
              
              <div className="d-grid">
                <button 
                  className="btn btn-primary" 
                  onClick={captureImage}
                >
                  <i className="bi bi-camera me-1"></i> Chụp ảnh mới
                </button>
              </div>
              
              <div className="mt-3 text-center text-muted">
                <small>Chụp nhiều ảnh với các góc độ và biểu cảm khác nhau để cải thiện độ chính xác.</small>
              </div>
            </div>
          </div>
        </div>
        
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">Khuôn mặt đã lưu ({faces.length})</h5>
            </div>
            <div className="card-body">
              {loading ? (
                <div className="text-center py-4">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Đang tải...</span>
                  </div>
                </div>
              ) : faces.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="bi bi-camera-video-off fs-1"></i>
                  <p className="mt-2">Chưa có khuôn mặt nào được lưu</p>
                </div>
              ) : (
                <div className="row row-cols-2 row-cols-lg-3 g-3">
                  {faces.map((face) => (
                    <div className="col" key={face.id}>
                    <div className="card h-100">
                      <img 
                        src={face.anhKhuonMat} 
                        className="card-img-top" 
                        alt={`Khuôn mặt ${face.id}`}
                        style={{ objectFit: 'cover', height: '120px' }}
                      />
                      <div className="card-body p-2 text-center">
                        <p className="card-text small text-muted mb-1">
                          {new Date(face.ngayTao || Date.now()).toLocaleDateString('vi-VN')}
                        </p>
                        <button 
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => deleteFace(face.id)}
                        >
                          <i className="bi bi-trash"></i> Xóa
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  </div>
);
};

export default StudentFaceManager;