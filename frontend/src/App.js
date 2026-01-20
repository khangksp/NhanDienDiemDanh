import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import Dashboard from './components/Dashboard';
import FaceCapture from './components/FaceCapture';
import AttendanceList from './components/AttendanceList';
import Navbar from './components/Navbar';
import FaceManager from './pages/FaceManager';

function App() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleAttendanceSuccess = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <Router>
      <div className="App">
        <Navbar />
        <div className="container mt-4">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/attendance" element={<FaceCapture />} />
            <Route path="/attendance" element={<AttendanceList />} />
            <Route path="/face-manager" element={<FaceManager />} />
            <Route path="/report" element={<AttendanceList onRefreshTrigger={refreshTrigger} />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;