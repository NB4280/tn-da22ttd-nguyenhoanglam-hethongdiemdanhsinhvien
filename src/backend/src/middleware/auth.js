// Middleware xác thực JWT và phân quyền theo role
const jwt = require('jsonwebtoken');

// Bắt buộc người dùng phải đăng nhập (có token hợp lệ)
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Thiếu token xác thực' });
  }

  try {
    // Giải mã token -> gắn thông tin user vào req để các handler sau dùng
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, username: payload.username, role: payload.role };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
  }
}

// Giới hạn quyền truy cập theo role. Ví dụ: authorize('admin', 'lecturer')
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Bạn không có quyền truy cập tài nguyên này' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
