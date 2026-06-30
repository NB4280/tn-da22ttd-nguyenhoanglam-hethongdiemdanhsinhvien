// Điểm khởi động: nạp biến môi trường, kết nối DB, lắng nghe cổng
require('dotenv').config();

const app = require('./app');
const { pool } = require('./config/db');

const PORT = process.env.PORT || 5000;

// Kiểm tra cấu hình bắt buộc trước khi chạy (fail-fast)
function validateEnv() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    console.error('❌ JWT_SECRET thiếu hoặc quá ngắn (cần >= 32 ký tự). Đặt JWT_SECRET trong .env.');
    process.exit(1);
  }
  if (secret === 'doi_chuoi_bi_mat_nay_thanh_mot_chuoi_ngau_nhien_dai') {
    console.error('❌ JWT_SECRET đang dùng giá trị mẫu. Hãy đổi sang chuỗi ngẫu nhiên thật trong .env.');
    process.exit(1);
  }
}

async function start() {
  try {
    validateEnv();
    // Kiểm tra kết nối database trước khi mở server
    await pool.query('SELECT 1');
    console.log('✅ Đã kết nối PostgreSQL');

    app.listen(PORT, () => {
      console.log(`🚀 Server đang chạy tại http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ Không thể kết nối database:', err.message);
    process.exit(1);
  }
}

start();
