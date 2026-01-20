import api from './api';

const faceService = {
  // Lấy danh sách sinh viên
  getAllStudents: () => {
    return api.get('/api/sinh-vien/');
  },
  
  // Thêm sinh viên mới
  addStudent: (studentData) => {
    return api.post('/api/sinh-vien/', studentData);
  },
  
  // Đăng ký khuôn mặt
  registerFace: (faceData) => {
    return api.post('/api/du-lieu-khuon-mat/', faceData);
  },
  
  // Nhận diện khuôn mặt
  recognizeFace: (imageData) => {
    console.log("Calling recognizeFace API");
    console.log("Image data length:", imageData ? imageData.length : 'None');
    
    // Log ra URL đầy đủ
    const url = '/api/du-lieu-khuon-mat/nhan-dien/';
    console.log("API URL:", url);
    
    return api.post(url, { image: imageData })
      .then(response => {
        console.log("API Response:", response.data);
        return response;
      })
      .catch(error => {
        console.error("API Error:", error.response?.status, error.response?.data);
        throw error;
      });
  },
  
  // Điểm danh sinh viên
  markAttendance: (studentId, confidence) => {
    return api.post('/api/diem-danh/diem_danh_sinh_vien/', {
      sinhVien: studentId,
      doTinCay: confidence
    });
  },
  
  // Lấy dữ liệu điểm danh theo ngày
  getAttendanceByDate: (date) => {
    return api.get(`/api/diem-danh/?ngay=${date}`);
  }
};

export default faceService;