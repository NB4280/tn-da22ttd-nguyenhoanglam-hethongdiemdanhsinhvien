// Routes dành cho giảng viên — yêu cầu đăng nhập + role lecturer
// Phase 5: duyệt khuôn mặt
// Phase 7: quản lý buổi điểm danh
const express = require('express');
const {
  getPendingStudents,
  getMyStudents,
  approveStudent,
  rejectStudent,
  getStudentFaces,
  getReviewHistory,
  getMyClasses,
  getClassAttendance,
  getMyCohorts,
  getCohortAttendance,
  getMyProfile,
} = require('../controllers/lecturerController');
const {
  getMySessions,
  openSession,
  closeSession,
  reloadSession,
  getSessionDetail,
} = require('../controllers/attendanceSessionController');
const {
  getAttendanceReport,
  exportAttendanceCsv,
  getAttendanceDetail,
  getExamBan,
  exportExamBanCsv,
} = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Tất cả route yêu cầu đăng nhập + role lecturer
router.use(authenticate, authorize(ROLES.LECTURER));

// ── Phase 5: Duyệt khuôn mặt ──────────────────────────────────────────────
router.get('/pending-students', getPendingStudents);
router.get('/students', getMyStudents);
router.get('/students/:id/faces', getStudentFaces);       // Ảnh đăng ký + ảnh hồ sơ (đối chiếu)
router.get('/students/:id/review-history', getReviewHistory); // Nhật ký duyệt/từ chối
router.patch('/students/:id/approve', approveStudent);
router.patch('/students/:id/reject', rejectStudent);

// ── Phase 7: Quản lý buổi điểm danh (lịch do admin lên — GV chỉ mở/đóng) ──
router.get('/sessions', getMySessions);                    // Danh sách buổi học
router.get('/sessions/:id', getSessionDetail);             // Chi tiết 1 buổi
router.patch('/sessions/:id/open', openSession);           // Mở buổi + load AI cache
router.patch('/sessions/:id/close', closeSession);         // Đóng buổi + xóa AI cache
router.patch('/sessions/:id/reload', reloadSession);       // Nạp lại gallery giữa buổi

// ── Phase 8: Lớp & báo cáo thống kê ──────────────────────────────────────
router.get('/profile', getMyProfile);                          // Thông tin cá nhân GV
router.get('/classes', getMyClasses);                          // Lớp GV phụ trách (cho bộ lọc)
router.get('/classes/:code/students', getClassAttendance);     // Chuyên cần từng SV trong 1 lớp
router.get('/cohorts', getMyCohorts);                          // Lớp sinh hoạt GV cố vấn
router.get('/cohorts/:class_name/students', getCohortAttendance); // Chuyên cần tổng hợp SV cố vấn
router.get('/reports/attendance', getAttendanceReport);        // Thống kê điểm danh
router.get('/reports/attendance/export', exportAttendanceCsv); // Xuất CSV
router.get('/reports/attendance-detail', getAttendanceDetail); // Chi tiết buổi vắng của 1 SV
router.get('/reports/exam-ban', getExamBan);                   // Danh sách cấm thi (lớp của GV)
router.get('/reports/exam-ban/export', exportExamBanCsv);      // Xuất CSV cấm thi

module.exports = router;
