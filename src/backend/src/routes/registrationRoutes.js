// Routes đăng ký khuôn mặt — dành cho sinh viên đã đăng nhập
const express = require('express');
const { getActiveSession, scanFace, getMyRegistrationStatus } = require('../controllers/registrationController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Tất cả route yêu cầu đăng nhập + role student
router.use(authenticate, authorize(ROLES.STUDENT));

router.get('/active', getActiveSession);       // Kiểm tra đợt đang mở
router.get('/status', getMyRegistrationStatus); // Trạng thái đăng ký của bản thân
router.post('/scan', scanFace);                // Quét khuôn mặt đăng ký

module.exports = router;
