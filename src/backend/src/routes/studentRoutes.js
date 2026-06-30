// Routes dành cho sinh viên đã đăng nhập (Phase 8: lịch sử điểm danh)
const express = require('express');
const { getMyAttendance } = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Tất cả route yêu cầu đăng nhập + role student
router.use(authenticate, authorize(ROLES.STUDENT));

router.get('/attendance', getMyAttendance); // Lịch sử điểm danh của bản thân

module.exports = router;
