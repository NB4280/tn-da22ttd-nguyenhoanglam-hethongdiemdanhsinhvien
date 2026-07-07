-- Migration 005 — Lưu ảnh khuôn mặt lúc đăng ký (để giảng viên xem & đối chiếu)
-- Dùng cho DB ĐANG CHẠY (đã có dữ liệu). KHÔNG xóa bảng như schema.sql.
-- Chạy: psql -d face_attendance -f database/migrations/005_face_images.sql
-- An toàn chạy lại nhiều lần (idempotent).
--
-- Trước đây đăng ký chỉ lưu embedding (face_embeddings), KHÔNG lưu ảnh → GV duyệt "mù".
-- Bảng này lưu 5 ảnh (mỗi góc 1 dòng) dạng base64 để GV xem khi duyệt.
-- Ảnh hồ sơ dùng cột students.avatar_url (đã có sẵn), không cần thêm.

BEGIN;

CREATE TABLE IF NOT EXISTS face_images (
  image_id   SERIAL PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  angle      VARCHAR(20),               -- 'front' | 'left' | 'right' | 'up' | 'down'
  image      TEXT NOT NULL,             -- ảnh base64 data URI (JPEG ~640×480)
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_face_images_student ON face_images(student_id);

COMMIT;
