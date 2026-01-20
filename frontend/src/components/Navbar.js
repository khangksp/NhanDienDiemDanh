import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const Navbar = () => {
  const location = useLocation();
  
  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary">
      <div className="container">
        <Link className="navbar-brand" to="/">
          <i className="bi bi-camera-video me-2"></i>
          Điểm Danh Khuôn Mặt - 25TH01
        </Link>
        
        <button 
          className="navbar-toggler" 
          type="button" 
          data-bs-toggle="collapse" 
          data-bs-target="#navbarNav"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        
        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav ms-auto">
            <li className="nav-item">
              <Link 
                className={`nav-link ${location.pathname === '/' ? 'active' : ''}`} 
                to="/"
              >
                <i className="bi bi-house-door me-1"></i> Trang chủ
              </Link>
            </li>
            
            <li className="nav-item">
              <Link 
                className={`nav-link ${location.pathname === '/attendance' ? 'active' : ''}`} 
                to="/attendance"
              >
                <i className="bi bi-camera me-1"></i> Điểm danh
              </Link>
            </li>

             {/* Thêm mục quản lý khuôn mặt */}
             <li className="nav-item">
              <Link 
                className={`nav-link ${location.pathname === '/face-manager' ? 'active' : ''}`} 
                to="/face-manager"
              >
                <i className="bi bi-images me-1"></i> Quản lý khuôn mặt
              </Link>
            </li>
            
            <li className="nav-item">
              <Link 
                className={`nav-link ${location.pathname === '/report' ? 'active' : ''}`} 
                to="/report"
              >
                <i className="bi bi-file-earmark-text me-1"></i> Báo cáo
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;