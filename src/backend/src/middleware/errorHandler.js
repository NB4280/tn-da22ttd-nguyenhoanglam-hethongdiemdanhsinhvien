// Xử lý lỗi tập trung — đặt ở cuối chuỗi middleware trong app.js
function notFound(req, res, next) {
  res.status(404).json({ message: `Không tìm thấy đường dẫn: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars (next bắt buộc có để Express nhận diện đây là error handler)
function errorHandler(err, req, res, next) {
  console.error('💥 Lỗi:', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    message: err.message || 'Lỗi máy chủ nội bộ',
  });
}

module.exports = { notFound, errorHandler };
