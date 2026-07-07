// Logic xác thực: đăng nhập, lấy thông tin bản thân, đổi mật khẩu.
// LƯU Ý: Không có đăng ký công khai — mọi tài khoản do admin tạo (xem adminController).
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { USER_STATUS } = require('../utils/constants');
const { logActivity, logFromReq } = require('../services/activityLog');

// Tạo JWT từ thông tin user
function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/login
// Body: { username, password }
async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập username và password' });
    }

    const result = await query('SELECT * FROM users WHERE username = $1', [username]);
    const user = result.rows[0];

    // Không tiết lộ user tồn tại hay không -> thông báo chung
    if (!user) {
      return res.status(401).json({ message: 'Sai username hoặc mật khẩu' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Sai username hoặc mật khẩu' });
    }

    if (user.status && user.status !== USER_STATUS.ACTIVE) {
      return res.status(403).json({ message: 'Tài khoản đang bị khóa hoặc chưa kích hoạt' });
    }

    const token = signToken(user);
    logActivity({ actorId: user.id, actorName: user.username, actorRole: user.role, action: 'login', entityType: 'user', entityId: user.id, detail: `Đăng nhập` });
    res.json({
      message: 'Đăng nhập thành công',
      user: { id: user.id, username: user.username, role: user.role, status: user.status, must_change_password: user.must_change_password },
      token,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me  (cần token)
async function me(req, res, next) {
  try {
    const result = await query(
      'SELECT id, username, role, status, must_change_password, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    res.json({ user: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/change-password  (cần token)
// Body: { oldPassword, newPassword }
// Dùng khi người dùng đổi mật khẩu admin cấp ban đầu.
async function changePassword(req, res, next) {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: 'Vui lòng nhập mật khẩu cũ và mật khẩu mới' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
    }

    const result = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    const match = await bcrypt.compare(oldPassword, user.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Mật khẩu cũ không đúng' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    // Đổi mật khẩu xong → tắt cờ buộc đổi (qua được cổng đăng nhập đầu).
    await query('UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2', [newHash, req.user.id]);

    logFromReq(req, { action: 'change_password', entityType: 'user', entityId: req.user.id, detail: 'Đổi mật khẩu' });
    res.json({ message: 'Đổi mật khẩu thành công' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, me, changePassword };
