// Định nghĩa các endpoint xác thực
const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, me, changePassword } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Chống brute-force mật khẩu: giới hạn theo IP cho các endpoint nhạy cảm.
// CHỈ áp dụng cho login / change-password — KHÔNG dùng toàn cục để tránh
// chặn nhầm điểm danh realtime (check-in gọi liên tục) và quét khuôn mặt.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 10, // tối đa 10 lần / IP / cửa sổ
  standardHeaders: true, // trả RateLimit-* header
  legacyHeaders: false,
  message: { message: 'Quá nhiều lần thử. Vui lòng đợi ít phút rồi thử lại.' },
});

router.post('/login', authLimiter, login);
router.get('/me', authenticate, me);
router.post('/change-password', authenticate, authLimiter, changePassword);

module.exports = router;
