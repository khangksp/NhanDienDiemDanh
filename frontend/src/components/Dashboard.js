import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalStudents: 0,
    presentToday: 0,
    absentToday: 0,
    lateToday: 0,
    error: null
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const studentsResponse = await api.get('/api/sinh-vien/');
        const today = new Date().toISOString().split('T')[0];
        const attendanceResponse = await api.get(`/api/diem-danh/?ngay=${today}`);
        
        const totalStudents = studentsResponse.data.length;
        let presentCount = 0;
        let lateCount = 0;
        let attendedCount = 0;
        
        if (attendanceResponse.data.length > 0) {
          const records = attendanceResponse.data[0].chi_tiet;
          attendedCount = records.length;
          
          for (const record of records) {
            if (record.trangThai === 'có mặt') {
              presentCount++;
            } else if (record.trangThai === 'trễ') {
              lateCount++;
            }
          }
        }
        
        const absentCount = totalStudents - attendedCount;
        
        setStats({
          totalStudents,
          presentToday: presentCount,
          absentToday: absentCount,
          lateToday: lateCount,
          error: null
        });
        
        setLoading(false);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setLoading(false);
        setStats({
          totalStudents: 0,
          presentToday: 0,
          absentToday: 0,
          lateToday: 0,
          error: "Không thể tải dữ liệu. Vui lòng kiểm tra kết nối."
        });
      }
    };
    
    fetchStats();
  }, []);

  return (
    <div className="dashboard">
      <h1 className="mb-4">Hệ thống điểm danh khuôn mặt - Lớp 25TH01</h1>
      <div className="row mb-4">
        <div className="col">
          <div className="card bg-light">
            <div className="card-body">
              <h5 className="card-title">Môn học</h5>
              <p className="card-text fs-4">Kỹ thuật phân tích yêu cầu</p>
            </div>
          </div>
        </div>
        <div className="col">
          <div className="card bg-light">
            <div className="card-body">
              <h5 className="card-title">Giảng viên</h5>
              <p className="card-text fs-4">Huỳnh Quang Đức</p>
            </div>
          </div>
        </div>
      </div>
      
      <h2 className="mb-3">Thống kê hôm nay</h2>
      {loading ? (
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Đang tải...</span>
          </div>
        </div>
      ) : (
        <>
          {stats.error && (
            <div className="alert alert-danger" role="alert">
              {stats.error}
            </div>
          )}
          <div className="row">
            <div className="col-md-3">
              <div className="card bg-primary text-white mb-3">
                <div className="card-body">
                  <h5 className="card-title">Tổng số sinh viên</h5>
                  <p className="card-text display-4">{stats.totalStudents}</p>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-success text-white mb-3">
                <div className="card-body">
                  <h5 className="card-title">Có mặt</h5>
                  <p className="card-text display-4">{stats.presentToday}</p>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-danger text-white mb-3">
                <div className="card-body">
                  <h5 className="card-title">Vắng mặt</h5>
                  <p className="card-text display-4">{stats.absentToday}</p>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-warning text-dark mb-3">
                <div className="card-body">
                  <h5 className="card-title">Đi trễ</h5>
                  <p className="card-text display-4">{stats.lateToday}</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      
      <div className="row mt-4">
        <div className="col-md-4">
          <div className="card mb-3">
            <div className="card-body text-center">
              <h5 className="card-title">Đăng ký khuôn mặt</h5>
              <p className="card-text">Thêm sinh viên mới và đăng ký khuôn mặt</p>
              <Link to="/register" className="btn btn-primary">Đăng ký</Link>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card mb-3">
            <div className="card-body text-center">
              <h5 className="card-title">Điểm danh</h5>
              <p className="card-text">Bắt đầu điểm danh bằng nhận diện khuôn mặt</p>
              <Link to="/attendance" className="btn btn-success">Điểm danh</Link>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card mb-3">
            <div className="card-body text-center">
              <h5 className="card-title">Báo cáo</h5>
              <p className="card-text">Xem báo cáo điểm danh</p>
              <Link to="/report" className="btn btn-info">Xem báo cáo</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;