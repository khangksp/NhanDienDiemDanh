// Trong FaceManager.js
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import StudentFaceManager from '../components/StudentFaceManager';

const FaceManager = () => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState(null);
  
  useEffect(() => {
    fetchStudents();
  }, []);
  
  const fetchStudents = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/sinh-vien/');
      setStudents(response.data);
    } catch (error) {
      console.error('Error fetching students:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // Hàm xử lý khi chọn sinh viên
  const handleSelectStudent = (student) => {
    console.log("Selected student:", student); // Debug để đảm bảo đang chọn đúng sinh viên
    setSelectedStudent(student);
  };
  
  return (
    <div className="container py-4">
      <h2 className="mb-4">Quản lý khuôn mặt sinh viên</h2>
      
      {selectedStudent ? (
        // Hiển thị component quản lý khuôn mặt khi đã chọn sinh viên
        <div>
          <button 
            className="btn btn-outline-secondary mb-4"
            onClick={() => setSelectedStudent(null)}
          >
            <i className="bi bi-arrow-left me-1"></i> Quay lại danh sách
          </button>
          
          {/* Debug - Hiển thị thông tin sinh viên đã chọn */}
          <p>Đang quản lý: {selectedStudent.hoTen} (ID: {selectedStudent.id})</p>
          
          <StudentFaceManager 
            studentId={selectedStudent.id} 
            studentName={selectedStudent.hoTen} 
          />
        </div>
      ) : (
        // Hiển thị danh sách sinh viên nếu chưa chọn sinh viên
        <div>
          <div className="card bg-light mb-4">
            <div className="card-body">
              <p className="mb-0">
                <i className="bi bi-info-circle me-2"></i>
                Chọn một sinh viên từ danh sách để quản lý khuôn mặt. Thêm nhiều ảnh khuôn mặt sẽ giúp cải thiện độ chính xác của hệ thống nhận diện.
              </p>
            </div>
          </div>
          
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Danh sách sinh viên</h5>
              <span className="badge bg-primary">{students.length} sinh viên</span>
            </div>
            <div className="card-body">
              {loading ? (
                <div className="text-center py-4">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Đang tải...</span>
                  </div>
                </div>
              ) : students.length === 0 ? (
                <div className="text-center py-4 text-muted">
                  <p>Chưa có sinh viên nào được đăng ký</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover">
                    <thead>
                      <tr>
                        <th>Mã sinh viên</th>
                        <th>Họ tên</th>
                        <th>Khuôn mặt</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student) => (
                        <tr key={student.id}>
                          <td>{student.maSinhVien}</td>
                          <td>{student.hoTen}</td>
                          <td>
                            <span className="badge bg-success">
                              {student.so_luong_khuon_mat || 0} ảnh
                            </span>
                          </td>
                          <td>
                            <button 
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSelectStudent(student)}
                            >
                              <i className="bi bi-images me-1"></i> Quản lý khuôn mặt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FaceManager;