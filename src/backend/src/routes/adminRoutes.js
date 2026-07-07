// Endpoint quản trị — toàn bộ yêu cầu đăng nhập + quyền admin
const express = require('express');
const {
  createAdminAccount,
  listActivityLogs,
  createLecturer,
  createStudent,
  createBulkLecturers,
  createBulkStudents,
  listUsers,
  updateUserStatus,
  createCourse,
  createBulkCourses,
  updateCourse,
  deleteCourse,
  createClass,
  updateClass,
  deleteClass,
  createBulkClasses,
  listCourses,
  listLecturers,
  listClasses,
  listStudents,
  updateStudent,
} = require('../controllers/adminController');
const {
  createEnrollment,
  createBulkEnrollments,
  importClassStudents,
  getClassStudents,
  deleteEnrollment,
  getStudentEnrollments,
} = require('../controllers/enrollmentController');
const {
  createRegistrationSession,
  listRegistrationSessions,
  toggleRegistrationSession,
} = require('../controllers/registrationSessionController');
const {
  createCohort,
  createBulkCohorts,
  listCohorts,
  updateCohort,
  deleteCohort,
} = require('../controllers/cohortController');
const {
  createSession: createAdminSession,
  bulkSessions: bulkAdminSessions,
  listSessions: listAdminSessions,
  deleteSession: deleteAdminSession,
} = require('../controllers/adminSessionController');
const {
  getExamBanAdmin,
  exportExamBanCsv,
} = require('../controllers/reportController');
const {
  getAttendanceWindow,
  updateAttendanceWindow,
} = require('../controllers/settingsController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Khu quản trị dùng chung cho Super Admin (admin) và Quản trị viên (manager).
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

// Chỉ Super Admin: chặn riêng cho các thao tác quản lý tài khoản cấp quản trị.
const superAdminOnly = authorize(ROLES.ADMIN);

// Tài khoản cấp quản trị (Super Admin / Quản trị viên) — CHỈ Super Admin tạo được
router.post('/admin-accounts', superAdminOnly, createAdminAccount);

// Nhật ký hoạt động — CHỈ Super Admin xem
router.get('/activity-logs', superAdminOnly, listActivityLogs);

// Cấu hình khung giờ mở điểm danh (admin + quản trị viên)
router.get('/settings/attendance-window', getAttendanceWindow);
router.patch('/settings/attendance-window', updateAttendanceWindow);

// Tài khoản
router.post('/lecturers', createLecturer);
router.post('/lecturers/bulk', createBulkLecturers);
router.get('/lecturers', listLecturers);
router.post('/students', createStudent);
router.post('/students/bulk', createBulkStudents);
router.get('/students', listStudents);
router.patch('/students/:id', updateStudent);   // Cập nhật ảnh hồ sơ / họ tên SV
router.get('/users', listUsers);
router.patch('/users/:id/status', updateUserStatus);

// Lớp sinh hoạt (cohort) + cố vấn
router.post('/cohorts', createCohort);
router.post('/cohorts/bulk', createBulkCohorts);
router.get('/cohorts', listCohorts);
router.patch('/cohorts/:class_name', updateCohort);
router.delete('/cohorts/:class_name', deleteCohort);

// Học vụ
router.post('/courses', createCourse);
router.post('/courses/bulk', createBulkCourses);
router.get('/courses', listCourses);
router.patch('/courses/:code', updateCourse);
router.delete('/courses/:code', deleteCourse);
router.post('/classes', createClass);
router.post('/classes/bulk', createBulkClasses);
router.get('/classes', listClasses);
router.patch('/classes/:code', updateClass);
router.delete('/classes/:code', deleteClass);

// Ghi danh
router.post('/enrollments', createEnrollment);
router.post('/enrollments/bulk', createBulkEnrollments);
router.post('/enrollments/import', importClassStudents); // import roster theo mã SV (Excel)
router.delete('/enrollments/:id', deleteEnrollment);
router.get('/classes/:code/students', getClassStudents);
router.get('/enrollments/student/:id', getStudentEnrollments);

// Báo cáo cấm thi (toàn trường)
router.get('/reports/exam-ban', getExamBanAdmin);
router.get('/reports/exam-ban/export', exportExamBanCsv);

// Lịch buổi điểm danh (admin lên lịch; GV chỉ mở/đóng)
router.post('/sessions', createAdminSession);
router.post('/sessions/bulk', bulkAdminSessions);
router.get('/sessions', listAdminSessions);
router.delete('/sessions/:id', deleteAdminSession);

// Đợt đăng ký khuôn mặt
router.post('/registration-sessions', createRegistrationSession);
router.get('/registration-sessions', listRegistrationSessions);
router.patch('/registration-sessions/:id/toggle', toggleRegistrationSession);

module.exports = router;
