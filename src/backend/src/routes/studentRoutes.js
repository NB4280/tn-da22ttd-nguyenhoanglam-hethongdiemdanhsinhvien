// Routes dành cho sinh viên đã đăng nhập (Phase 8: lịch sử điểm danh)
const express = require('express');
const { getMyAttendance, getMyTimetable, getMyProfile } = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Tất cả route yêu cầu đăng nhập + role student
router.use(authenticate, authorize(ROLES.STUDENT));

router.get('/attendance', getMyAttendance); // Lịch sử điểm danh của bản thân
router.get('/timetable', getMyTimetable);   // Thời khóa biểu (tô màu theo kết quả điểm danh)
router.get('/profile', getMyProfile);       // Thông tin cá nhân + avatar + lớp đã ghi danh

module.exports = router;
