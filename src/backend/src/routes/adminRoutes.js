// Endpoint quản trị — toàn bộ yêu cầu đăng nhập + quyền admin
const express = require('express');
const {
  createLecturer,
  createStudent,
  createBulkLecturers,
  createBulkStudents,
  listUsers,
  updateUserStatus,
  createCourse,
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
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Áp dụng cho tất cả route phía dưới
router.use(authenticate, authorize(ROLES.ADMIN));

// Tài khoản
router.post('/lecturers', createLecturer);
router.post('/lecturers/bulk', createBulkLecturers);
router.get('/lecturers', listLecturers);
router.post('/students', createStudent);
router.post('/students/bulk', createBulkStudents);
router.get('/students', listStudents);
router.get('/users', listUsers);
router.patch('/users/:id/status', updateUserStatus);

// Lớp sinh hoạt (cohort) + cố vấn
router.post('/cohorts', createCohort);
router.get('/cohorts', listCohorts);
router.patch('/cohorts/:class_name', updateCohort);
router.delete('/cohorts/:class_name', deleteCohort);

// Học vụ
router.post('/courses', createCourse);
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
