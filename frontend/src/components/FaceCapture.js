import React, { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import api from '../services/api';

const FaceCapture = () => {
  const [attendanceActive, setAttendanceActive] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [recognizedData, setRecognizedData] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [currentConfig, setCurrentConfig] = useState(null);
  const [allConfigs, setAllConfigs] = useState([]);
  const [manualMode, setManualMode] = useState(false);
  
  // State quản lý số lần quét và thời gian quét tiếp
  const [scanCount, setScanCount] = useState(0);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [cooldownTimeLeft, setCooldownTimeLeft] = useState(0);
  const cooldownTimerRef = useRef(null);
  
  const webcamRef = useRef(null);
  const captureIntervalRef = useRef(null);
  
  const MAX_SCAN_ATTEMPTS = 3;
  const COOLDOWN_MINUTES = 15;
  
  const videoConstraints = {
    width: 640,
    height: 480,
    facingMode: "user"
  };
  
  // Khôi phục trạng thái scan count từ localStorage khi component mount
  useEffect(() => {
    const storedScanData = JSON.parse(localStorage.getItem('faceAttendanceScanData')) || {};
    const currentDate = new Date().toDateString();
    
    // Nếu dữ liệu được lưu từ ngày hôm nay
    if (storedScanData.date === currentDate) {
      // Khôi phục scan count
      setScanCount(storedScanData.scanCount || 0);
      
      // Kiểm tra cooldown
      if (storedScanData.cooldownEnd) {
        const cooldownEndTime = new Date(storedScanData.cooldownEnd).getTime();
        const currentTime = new Date().getTime();
        
        if (cooldownEndTime > currentTime) {
          // Cooldown vẫn còn hiệu lực
          setCooldownActive(true);
          setCooldownTimeLeft(Math.ceil((cooldownEndTime - currentTime) / 1000));
          startCooldownTimer(Math.ceil((cooldownEndTime - currentTime) / 1000));
        }
      }
    } else {
      // Nếu là ngày mới, reset dữ liệu
      resetScanData();
    }
    
    fetchCurrentConfig();
    fetchAttendanceHistory();
    console.log("Component mounted");
    
    return () => {
      if (captureIntervalRef.current) {
        clearInterval(captureIntervalRef.current);
      }
      if (cooldownTimerRef.current) {
        clearInterval(cooldownTimerRef.current);
      }
    };
  }, []);
  
  // Lưu trạng thái scan count vào localStorage khi thay đổi
  useEffect(() => {
    const currentDate = new Date().toDateString();
    const cooldownEndTime = cooldownActive ? 
      new Date(new Date().getTime() + cooldownTimeLeft * 1000).toISOString() : null;
    
    localStorage.setItem('faceAttendanceScanData', JSON.stringify({
      date: currentDate,
      scanCount: scanCount,
      cooldownEnd: cooldownEndTime
    }));
  }, [scanCount, cooldownActive, cooldownTimeLeft]);
  
  // Reset dữ liệu quét khuôn mặt
  const resetScanData = () => {
    setScanCount(0);
    setCooldownActive(false);
    setCooldownTimeLeft(0);
    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }
    localStorage.removeItem('faceAttendanceScanData');
  };
  
  // Bắt đầu đếm ngược cooldown
  const startCooldownTimer = (durationInSeconds) => {
    setCooldownTimeLeft(durationInSeconds);
    setCooldownActive(true);
    
    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }
    
    cooldownTimerRef.current = setInterval(() => {
      setCooldownTimeLeft(prevTime => {
        if (prevTime <= 1) {
          // Kết thúc cooldown
          clearInterval(cooldownTimerRef.current);
          setCooldownActive(false);
          resetScanData(); // Reset scan count khi cooldown kết thúc
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);
  };
  
  // Định dạng thời gian cooldown
  const formatCooldownTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };
  
  // Lấy cấu hình buổi học hiện tại
  const fetchCurrentConfig = useCallback(async () => {
    try {
      console.log("Fetching current config...");
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const currentTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
      console.log("Current time:", currentTime);
      
      // Lấy tất cả cấu hình
      const response = await api.get('/api/cau-hinh/');
      console.log("All configs from API:", response.data);
      setAllConfigs(response.data);
      
      // Tìm cấu hình phù hợp với thời gian hiện tại
      const config = response.data.find(cfg => {
        // Kiểm tra xem các trường thời gian có tồn tại không
        if (!cfg.thoiGianBatDau || !cfg.thoiGianKetThuc) {
          console.log(`Config ${cfg.buoiHoc} is missing time fields`);
          return false;
        }
        
        // Chuyển đổi chuỗi thời gian thành phút trong ngày để so sánh
        const startParts = cfg.thoiGianBatDau.split(':');
        const endParts = cfg.thoiGianKetThuc.split(':');
        
        if (startParts.length < 2 || endParts.length < 2) {
          console.log(`Config ${cfg.buoiHoc} has invalid time format`);
          return false;
        }
        
        const startHours = parseInt(startParts[0]);
        const startMinutes = parseInt(startParts[1]);
        const endHours = parseInt(endParts[0]);
        const endMinutes = parseInt(endParts[1]);
        
        const startTotalMinutes = startHours * 60 + startMinutes;
        const endTotalMinutes = endHours * 60 + endMinutes;
        const currentTotalMinutes = hours * 60 + minutes;
        
        console.log(`Time in minutes - Current: ${currentTotalMinutes}, Start: ${startTotalMinutes}, End: ${endTotalMinutes}`);
        
        const isWithinTimeRange = currentTotalMinutes >= startTotalMinutes && currentTotalMinutes <= endTotalMinutes;
        console.log(`Is within time range: ${isWithinTimeRange}`);
        
        return isWithinTimeRange;
      });
      
      if (config) {
        console.log("Found matching config:", config);
        setCurrentConfig(config);
      } else {
        console.log("No matching config found for current time");
        // Nếu ở chế độ thủ công, giữ nguyên cấu hình hiện tại
        if (!manualMode) {
          setCurrentConfig(null);
        }
      }
    } catch (error) {
      console.error('Error fetching current config:', error);
      showMessage('Lỗi khi tải cấu hình buổi học.', 'danger');
    }
  }, [manualMode]);

  const fetchAttendanceHistory = useCallback(async () => {
    try {
      console.log("Fetching attendance history...");
      const today = new Date().toISOString().split('T')[0];
      console.log("Today's date:", today);
      
      const response = await api.get(`/api/diem-danh/?ngay=${today}`);
      console.log("Attendance data:", response.data);
      
      if (!currentConfig) {
        console.log("No current config, clearing attendance history");
        setAttendanceHistory([]);
        return;
      }
      
      if (response.data.length > 0) {
        // Lọc danh sách điểm danh theo buổi học hiện tại
        const currentSessionData = response.data.find(data => 
          data.cauHinh && data.cauHinh.buoiHoc === currentConfig.buoiHoc
        );
        
        if (currentSessionData) {
          console.log("Found matching session data:", currentSessionData);
          setAttendanceHistory(currentSessionData.chi_tiet);
        } else {
          console.log("No matching session data found");
          setAttendanceHistory([]);
        }
      } else {
        console.log("No attendance data found for today");
        setAttendanceHistory([]);
      }
    } catch (error) {
      console.error('Error fetching attendance history:', error);
      showMessage('Không thể tải lịch sử điểm danh. Vui lòng kiểm tra kết nối.', 'danger');
    }
  }, [currentConfig]);

  const refreshAttendanceList = async () => {
    try {
      // Tải lại cấu hình hiện tại dựa trên thời gian
      await fetchCurrentConfig();
      // Tải lại danh sách điểm danh
      await fetchAttendanceHistory();
      showMessage('Đã làm mới danh sách điểm danh.', 'success');
    } catch (error) {
      console.error('Error refreshing attendance list:', error);
      showMessage('Lỗi khi làm mới danh sách điểm danh.', 'danger');
    }
  };

  const showMessage = (text, type) => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => {
      setMessage('');
    }, 5000);
  };

  const startAttendance = () => {
    if (!currentConfig && !manualMode) {
      showMessage('Không thể bắt đầu điểm danh vì không có buổi học hiện tại.', 'warning');
      return;
    }
    
    // Kiểm tra cooldown
    if (cooldownActive) {
      showMessage(`Bạn đã đạt giới hạn quét khuôn mặt. Vui lòng đợi ${formatCooldownTime(cooldownTimeLeft)} phút nữa.`, 'warning');
      return;
    }
    
    // Kiểm tra số lần quét
    if (scanCount >= MAX_SCAN_ATTEMPTS) {
      setCooldownActive(true);
      startCooldownTimer(COOLDOWN_MINUTES * 60);
      showMessage(`Đã đạt giới hạn ${MAX_SCAN_ATTEMPTS} lần quét. Vui lòng đợi ${COOLDOWN_MINUTES} phút để thử lại.`, 'warning');
      return;
    }
    
    setAttendanceActive(true);
    setRecognizedData(null);
    captureIntervalRef.current = setInterval(captureAndRecognize, 8000);
  };

  const stopAttendance = () => {
    setAttendanceActive(false);
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
  };

  const handleManualModeToggle = () => {
    setManualMode(!manualMode);
  };

  const handleSelectConfig = (e) => {
    const selectedId = parseInt(e.target.value);
    if (selectedId) {
      const selectedConfig = allConfigs.find(c => c.id === selectedId);
      if (selectedConfig) {
        console.log("Manually selected config:", selectedConfig);
        setCurrentConfig(selectedConfig);
        fetchAttendanceHistory();
      }
    } else {
      setCurrentConfig(null);
    }
  };

  const captureAndRecognize = useCallback(async () => {
    if (processing || !webcamRef.current) return;

    try {
      setProcessing(true);

      const imageSrc = webcamRef.current.getScreenshot();
      if (!imageSrc) {
        showMessage('Không thể truy cập webcam.', 'danger');
        return;
      }

      const response = await api.post('/api/du-lieu-khuon-mat/nhan-dien/', {
        image: imageSrc
      });

      if (response.data.recognized) {
        // Tăng số lần quét
        setScanCount(prevCount => {
          const newCount = prevCount + 1;
          
          // Nếu đạt giới hạn quét, dừng quét và bắt đầu cooldown
          if (newCount >= MAX_SCAN_ATTEMPTS) {
            stopAttendance();
            setCooldownActive(true);
            startCooldownTimer(COOLDOWN_MINUTES * 60);
            showMessage(`Đã đạt giới hạn ${MAX_SCAN_ATTEMPTS} lần quét. Vui lòng đợi ${COOLDOWN_MINUTES} phút để thử lại.`, 'warning');
          }
          
          return newCount;
        });
        
        // Không cần kiểm tra lại cấu hình hiện tại, sử dụng cấu hình đã chọn
        const attendanceResponse = await api.post('/api/diem-danh/diem_danh_sinh_vien/', {
          sinhVien: response.data.sinhVien.id,
          doTinCay: response.data.confidence
        });

        await fetchAttendanceHistory();

        setRecognizedData({
          student: response.data.sinhVien,
          message: attendanceResponse.data.message,
          status: attendanceResponse.data.trangThai,
          time: attendanceResponse.data.thoiGian,
          confidence: response.data.confidence,
          buoiHoc: currentConfig ? currentConfig.buoiHoc : 'N/A'
        });

        if (captureIntervalRef.current) {
          clearInterval(captureIntervalRef.current);
          setTimeout(() => {
            if (attendanceActive) {
              captureIntervalRef.current = setInterval(captureAndRecognize, 8000);
            }
          }, 3000);
        }
      }
    } catch (error) {
      console.error('Error in captureAndRecognize:', error);
      if (error.response && error.response.data.error === 'Không phát hiện khuôn mặt') {
        // Không hiển thị lỗi nếu không phát hiện khuôn mặt
      } else {
        showMessage('Có lỗi xảy ra trong quá trình nhận diện.', 'danger');
      }
    } finally {
      setProcessing(false);
    }
  }, [attendanceActive, currentConfig]);

  return (
    <div className="face-attendance">
      <h2 className="mb-4">
        Điểm danh bằng khuôn mặt 
        {currentConfig && ` - Buổi ${currentConfig.buoiHoc}`}
        {!currentConfig && manualMode && " - Chế độ thủ công"}
      </h2>
      
      {message && (
        <div className={`alert alert-${messageType}`} role="alert">
          {message}
        </div>
      )}
      
      <div className="row">
        <div className="col-md-6">
          <div className="card mb-4">
            <div className="card-body">
              <h5 className="card-title">Camera nhận diện</h5>
              
              {cooldownActive ? (
                <div className="alert alert-warning mb-3">
                  <h5 className="alert-heading">Giới hạn điểm danh!</h5>
                  <p>Bạn đã đạt giới hạn {MAX_SCAN_ATTEMPTS} lần quét khuôn mặt.</p>
                  <hr />
                  <p className="mb-0">Thời gian chờ còn lại: <strong>{formatCooldownTime(cooldownTimeLeft)}</strong></p>
                </div>
              ) : (
                <div className="alert alert-info mb-3">
                  <p className="mb-0">Số lần quét còn lại: <strong>{MAX_SCAN_ATTEMPTS - scanCount}</strong></p>
                </div>
              )}
              
              <div className="webcam-container text-center mb-3">
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  videoConstraints={videoConstraints}
                  className="img-fluid rounded"
                />
              </div>
              
              <div className="d-grid">
                {!attendanceActive ? (
                  <button 
                    className="btn btn-success" 
                    onClick={startAttendance}
                    disabled={(!currentConfig && !manualMode) || cooldownActive || scanCount >= MAX_SCAN_ATTEMPTS}
                  >
                    Bắt đầu điểm danh
                  </button>
                ) : (
                  <button 
                    className="btn btn-danger" 
                    onClick={stopAttendance}
                  >
                    Dừng điểm danh
                  </button>
                )}
              </div>
            </div>
            {attendanceActive && (
              <div className="card-footer bg-light">
                <div className="d-flex align-items-center">
                  <div className="spinner-grow spinner-grow-sm text-success me-2" role="status">
                    <span className="visually-hidden">Đang hoạt động...</span>
                  </div>
                  <div>Hệ thống đang hoạt động. Vui lòng nhìn vào camera.</div>
                </div>
              </div>
            )}
          </div>
          
          {recognizedData && (
            <div className="card mb-4">
              <div className="card-header bg-success text-white">
                Nhận diện thành công!
              </div>
              <div className="card-body">
                <div className="d-flex align-items-center mb-3">
                  <div className="avatar bg-light rounded-circle p-3 me-3">
                    <i className="bi bi-person-check-fill fs-1"></i>
                  </div>
                  <div>
                    <h5 className="mb-0">{recognizedData.student.hoTen}</h5>
                    <div>MSSV: {recognizedData.student.maSinhVien}</div>
                    <div className="text-muted small">
                      Độ tin cậy: {(recognizedData.confidence * 100).toFixed(2)}%
                    </div>
                    <div className="text-muted small">
                      Buổi học: {recognizedData.buoiHoc}
                    </div>
                  </div>
                </div>
                
                <div className="alert alert-info mb-0">
                  {recognizedData.message}
                </div>
              </div>
            </div>
          )}
        </div>
        
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">
                Danh sách điểm danh hôm nay
                {currentConfig && ` - Buổi ${currentConfig.buoiHoc}`}
                {!currentConfig && manualMode && " - Chế độ thủ công"}
              </h5>
            </div>
            <div className="card-body">
              <div className="d-flex justify-content-end mb-3">
                <button 
                  className="btn btn-primary"
                  onClick={refreshAttendanceList}
                >
                  <i className="bi bi-arrow-clockwise me-1"></i> Làm mới danh sách
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-striped">
                  <thead>
                    <tr>
                      <th>Mã SV</th>
                      <th>Họ tên</th>
                      <th>Trạng thái</th>
                      <th>Thời gian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceHistory.map((record, idx) => (
                      <tr key={record.sinhVien.id || idx}>
                        <td>{record.sinhVien?.maSinhVien || 'N/A'}</td>
                        <td>{record.sinhVien?.hoTen || 'N/A'}</td>
                        <td>
                          <span className={`badge ${
                            record.trangThai === 'có mặt' ? 'bg-success' : 
                            record.trangThai === 'trễ' ? 'bg-warning' : 'bg-danger'
                          }`}>
                            {record.trangThai}
                          </span>
                        </td>
                        <td>
                          {record.thoiGianDiemDanh 
                            ? new Date(record.thoiGianDiemDanh).toLocaleTimeString('vi-VN') 
                            : 'N/A'}
                        </td>
                      </tr>
                    ))}
                    {attendanceHistory.length === 0 && (
                      <tr>
                        <td colSpan="4" className="text-center">
                          {currentConfig 
                            ? `Chưa có dữ liệu điểm danh cho buổi ${currentConfig.buoiHoc} hôm nay` 
                            : 'Chưa có dữ liệu điểm danh hôm nay'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaceCapture;