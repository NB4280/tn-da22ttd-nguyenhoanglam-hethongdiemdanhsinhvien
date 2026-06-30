// Cấu hình ứng dụng Express (tách riêng với việc khởi động server để dễ test)
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const lecturerRoutes = require('./routes/lecturerRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const studentRoutes = require('./routes/studentRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Middleware nền tảng
// helmet: thêm các HTTP security header cơ bản (đặt sớm nhất)
app.use(helmet());
// CORS: chỉ cho phép frontend (đổi qua FRONTEND_URL khi deploy)
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
// Giới hạn 10mb vì body chứa ảnh base64 từ camera (mặc định Express chỉ 100kb → ảnh sẽ bị 413)
app.use(express.json({ limit: '10mb' })); // parse JSON body
app.use(morgan('dev')); // log request ra console

// Health check — kiểm tra server còn sống
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'face-attendance-backend' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/registration', registrationRoutes);
app.use('/api/lecturer', lecturerRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/student', studentRoutes);

// Xử lý 404 và lỗi (phải đặt cuối cùng)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
