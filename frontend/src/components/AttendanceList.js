import React, { useState, useEffect, useCallback } from 'react'; 
import api from '../services/api';
import * as XLSX from 'xlsx';

const AttendanceList = ({ onRefreshTrigger }) => {
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    present: 0,
    absent: 0,
    late: 0,
    total: 0
  });
  const [buoiHocList, setBuoiHocList] = useState([]);
  const [selectedBuoiHoc, setSelectedBuoiHoc] = useState(null);

  const fetchStudents = async () => {
    try {
      const response = await api.get('/api/diem-danh/students-from-excel/');
      return response.data;
    } catch (error) {
      console.error('Error fetching students from Excel:', error);
      return [];
    }
  };

  const fetchBuoiHoc = async () => {
    try {
      // Lấy tất cả buổi học đã cấu hình
      const configResponse = await api.get('/api/cau-hinh/');
      const allConfigs = configResponse.data;
      const allBuoiHoc = allConfigs.map(config => config.buoiHoc).sort((a, b) => a - b);
      
      // Lấy dữ liệu điểm danh cho ngày đã chọn
      const response = await api.get(`/api/diem-danh/?ngay=${selectedDate}`);
      
      // Tìm các buổi học đã có điểm danh trong ngày
      const buoiHocWithAttendance = response.data
        .filter(item => item.cauHinh)
        .map(item => item.cauHinh.buoiHoc);
      
      setBuoiHocList(allBuoiHoc);
      
      // Nếu không có buổi học nào được chọn hoặc buổi học đã chọn không có trong danh sách
      if (!selectedBuoiHoc || !allBuoiHoc.includes(selectedBuoiHoc)) {
        // Ưu tiên chọn buổi học cao nhất có dữ liệu, nếu không thì chọn buổi học cao nhất
        const highestBuoiWithData = Math.max(...buoiHocWithAttendance, 0);
        if (highestBuoiWithData > 0) {
          setSelectedBuoiHoc(highestBuoiWithData);
        } else if (allBuoiHoc.length > 0) {
          setSelectedBuoiHoc(allBuoiHoc[allBuoiHoc.length - 1]);
        }
      }
      
      return allBuoiHoc;
    } catch (error) {
      console.error('Error fetching buoi hoc:', error);
      return [];
    }
  };

  const fetchAttendance = async (allStudents) => {
    try {
      setLoading(true);
      
      await fetchBuoiHoc();
      
      if (!selectedBuoiHoc) {
        setAttendanceRecords([]);
        setStats({ present: 0, late: 0, absent: 0, total: allStudents.length });
        return;
      }
      
      const response = await api.get(`/api/diem-danh/?ngay=${selectedDate}`);
      
      let presentCount = 0;
      let lateCount = 0;
      
      // Tìm bản ghi điểm danh cho buổi học đã chọn
      const currentSessionData = response.data.find(data => 
        data.cauHinh && data.cauHinh.buoiHoc === selectedBuoiHoc
      );
      
      // Lấy chi tiết điểm danh cho buổi học hiện tại
      const currentSessionDetails = currentSessionData ? currentSessionData.chi_tiet : [];
      
      // Tạo map để tra cứu nhanh
      const attendanceMap = {};
      currentSessionDetails.forEach(detail => {
        if (detail.sinhVien && detail.sinhVien.id) {
          attendanceMap[detail.sinhVien.id] = detail;
          
          if (detail.trangThai === 'có mặt') {
            presentCount++;
          } else if (detail.trangThai === 'trễ') {
            lateCount++;
          }
        }
      });
      
      // Tạo danh sách điểm danh cho từng sinh viên
      const attendanceData = allStudents.map(student => {
        const studentDetail = attendanceMap[student.id];
        
        return {
          student: student,
          trangThai: studentDetail ? studentDetail.trangThai : 'vắng',
          thoiGianDiemDanh: studentDetail ? studentDetail.thoiGianDiemDanh : null,
          doTinCayNhanDien: studentDetail ? studentDetail.doTinCayNhanDien : 0
        };
      });
      
      setAttendanceRecords(attendanceData);
      
      setStats({
        present: presentCount,
        late: lateCount,
        absent: allStudents.length - (presentCount + lateCount),
        total: allStudents.length
      });
      
    } catch (error) {
      console.error('Error fetching attendance:', error);
      setAttendanceRecords([]);
      setStats({ present: 0, late: 0, absent: 0, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  const loadData = useCallback(async () => {
    const allStudents = await fetchStudents();
    setStudents(allStudents);
    await fetchAttendance(allStudents);
  }, [selectedDate, selectedBuoiHoc]);

  useEffect(() => {
    loadData();
  }, [selectedDate, selectedBuoiHoc, loadData, onRefreshTrigger]);

  const handleDateChange = (event) => {
    setSelectedDate(event.target.value);
  };
  
  const handleBuoiHocChange = (event) => {
    setSelectedBuoiHoc(parseInt(event.target.value));
  };
  
  const handleRefresh = () => {
    loadData();
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'có mặt':
        return 'bg-success';
      case 'trễ':
        return 'bg-warning text-dark';
      default:
        return 'bg-danger';
    }
  };
  
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const options = { 
      year: 'numeric', 
      month: '2-digit', 
      day: '2-digit',
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false
    };
    return date.toLocaleDateString('vi-VN', options).replace(',', '');
  };
  
  const handleExportExcel = async () => {
    try {
      // Lấy tất cả các buổi học đã cấu hình
      const cauHinhResponse = await api.get('/api/cau-hinh/');
      const allCauHinh = cauHinhResponse.data;
      
      // Tất cả dữ liệu điểm danh cho ngày đã chọn
      const attendanceResponse = await api.get(`/api/diem-danh/?ngay=${selectedDate}`);
      
      // Tạo map theo buổi học
      const attendanceByBuoi = {};
      attendanceResponse.data.forEach(attendance => {
        if (attendance.cauHinh && attendance.chi_tiet) {
          const buoiHoc = attendance.cauHinh.buoiHoc;
          
          // Tạo map cho mỗi sinh viên
          const studentMap = {};
          attendance.chi_tiet.forEach(detail => {
            if (detail.sinhVien && detail.sinhVien.id) {
              studentMap[detail.sinhVien.id] = {
                trangThai: detail.trangThai,
                thoiGianDiemDanh: detail.thoiGianDiemDanh,
                doTinCay: detail.doTinCayNhanDien
              };
            }
          });
          
          attendanceByBuoi[buoiHoc] = studentMap;
        }
      });
      
      // Chuẩn bị dữ liệu cho file Excel
      const dataForExport = students.map((student, index) => {
        const row = {
          STT: index + 1,
          'Mã SV': student.maSinhVien || 'N/A',
          'Họ và Tên SV': student.hoTen,
          'Mã Lớp': student.maLop || '25TH01',
        };
        
        // Thêm cột cho mỗi buổi học
        allCauHinh.forEach(cauHinh => {
          const buoiHoc = cauHinh.buoiHoc;
          const studentAttendance = attendanceByBuoi[buoiHoc] || {};
          const status = studentAttendance[student.id] ? studentAttendance[student.id].trangThai : 'vắng';
          
          row[`Buổi ${buoiHoc}`] = status;
        });
        
        return row;
      });

      // Tạo file Excel
      const worksheet = XLSX.utils.json_to_sheet(dataForExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "DiemDanh");

      // Đặt độ rộng cột
      const wscols = [
        { wch: 5 },   // STT
        { wch: 15 },  // Mã SV
        { wch: 25 },  // Họ và Tên SV
        { wch: 10 },  // Mã Lớp
        ...Array(allCauHinh.length).fill({ wch: 10 }) // Các cột Buổi X
      ];
      
      worksheet['!cols'] = wscols;
      
      // Xuất file
      XLSX.writeFile(workbook, `DiemDanh_25TH01_${selectedDate}.xlsx`);
    } catch (error) {
      console.error('Error exporting Excel:', error);
      alert('Có lỗi xảy ra khi xuất file Excel. Vui lòng thử lại sau.');
    }
  };
  
  const handlePrintReport = () => {
    window.print();
  };
  
  return (
    <div className="attendance-list">
      <h2 className="mb-4">Báo cáo điểm danh</h2>
      
      <div className="row mb-4">
        <div className="col-md-3">
          <div className="date-picker d-flex align-items-center">
            <label htmlFor="date" className="me-2">Chọn ngày:</label>
            <input
              type="date"
              id="date"
              className="form-control"
              value={selectedDate}
              onChange={handleDateChange}
            />
          </div>
        </div>
        
        <div className="col-md-3">
          <div className="d-flex align-items-center">
            <label htmlFor="buoiHoc" className="me-2">Buổi học:</label>
            <select 
              id="buoiHoc" 
              className="form-select"
              value={selectedBuoiHoc || ''}
              onChange={handleBuoiHocChange}
              disabled={buoiHocList.length === 0}
            >
              {buoiHocList.length === 0 ? (
                <option value="">Không có buổi học</option>
              ) : (
                buoiHocList.map(buoi => (
                  <option key={buoi} value={buoi}>Buổi {buoi}</option>
                ))
              )}
            </select>
          </div>
        </div>
        
        <div className="col-md-6">
          <div className="d-flex justify-content-end">
            <button 
              className="btn btn-outline-secondary me-2"
              onClick={handleRefresh}
            >
              <i className="bi bi-arrow-clockwise"></i> Làm mới
            </button>
            <button 
              className="btn btn-outline-secondary me-2"
              onClick={handlePrintReport}
            >
              <i className="bi bi-printer"></i> In báo cáo
            </button>
            <button 
              className="btn btn-outline-primary"
              onClick={handleExportExcel}
            >
              <i className="bi bi-file-earmark-excel"></i> Xuất Excel
            </button>
          </div>
        </div>
      </div>
      
      <div className="row mb-4">
        <div className="col-md-3">
          <div className="card bg-primary text-white">
            <div className="card-body text-center">
              <h5 className="card-title">Tổng số</h5>
              <p className="display-4">{stats.total}</p>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-success text-white">
            <div className="card-body text-center">
              <h5 className="card-title">Có mặt</h5>
              <p className="display-4">{stats.present}</p>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-warning text-dark">
            <div className="card-body text-center">
              <h5 className="card-title">Đi trễ</h5>
              <p className="display-4">{stats.late}</p>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-danger text-white">
            <div className="card-body text-center">
              <h5 className="card-title">Vắng</h5>
              <p className="display-4">{stats.absent}</p>
            </div>
          </div>
        </div>
      </div>
      
      <div className="card">
        <div className="card-header">
          <h5 className="mb-0">
            Chi tiết điểm danh ngày {new Date(selectedDate).toLocaleDateString('vi-VN')} 
            {selectedBuoiHoc ? ` (Buổi ${selectedBuoiHoc})` : ''}
          </h5>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center my-4">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Đang tải...</span>
              </div>
              <p className="mt-2">Đang tải dữ liệu...</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-striped">
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Mã sinh viên</th>
                    <th>Họ tên</th>
                    <th>Trạng thái</th>
                    <th>Thời gian điểm danh</th>
                    <th>Độ tin cậy</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceRecords.map((record, index) => (
                    <tr key={record.student.id}>
                      <td>{index + 1}</td>
                      <td>{record.student.maSinhVien || 'N/A'}</td>
                      <td>{record.student.hoTen}</td>
                      <td>
                        <span className={`badge ${getStatusClass(record.trangThai)}`}>
                          {record.trangThai}
                        </span>
                      </td>
                      <td>{record.thoiGianDiemDanh ? formatDate(record.thoiGianDiemDanh) : 'N/A'}</td>
                      <td>
                        {record.doTinCayNhanDien > 0 
                          ? `${(record.doTinCayNhanDien * 100).toFixed(2)}%` 
                          : 'N/A'}
                      </td>
                    </tr>
                  ))}
                  {attendanceRecords.length === 0 && (
                    <tr>
                      <td colSpan="6" className="text-center">
                        {selectedBuoiHoc 
                          ? `Chưa có dữ liệu điểm danh cho buổi ${selectedBuoiHoc} ngày ${selectedDate}` 
                          : 'Không có dữ liệu điểm danh'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AttendanceList;