-- Migration 002 — Đăng ký khuôn mặt đa góc: nhiều embedding / sinh viên
-- Dùng cho DB ĐANG CHẠY (đã có dữ liệu). KHÔNG xóa bảng như schema.sql.
-- Chạy: psql -d face_attendance -f database/migrations/002_face_embeddings.sql
-- An toàn chạy lại nhiều lần (idempotent).
--
-- Thay vì 1 vector / SV ở students.face_vector (giữ lại, deprecated), embedding
-- giờ lưu ở bảng face_embeddings: 1 SV → nhiều dòng (mỗi góc mặt 1 vector).
-- Điểm danh so khớp với TẤT CẢ vector của SV rồi lấy điểm cao nhất (MAX cosine).

BEGIN;

-- ─── 1. Bảng lưu embedding đa góc ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS face_embeddings (
  embedding_id SERIAL PRIMARY KEY,
  student_id   VARCHAR(20) NOT NULL,
  embedding    JSONB NOT NULL,            -- 1 vector 512-D (InsightFace, đã normalize)
  angle        VARCHAR(20),               -- 'front' | 'left' | 'right' | 'up' | 'down'
  created_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_face_embeddings_student ON face_embeddings(student_id);

-- ─── 2. Backfill dữ liệu cũ ───────────────────────────────────────────────────
-- Mỗi SV đã có face_vector (1 vector) → tạo 1 dòng 'front' trong bảng mới.
-- Guard NOT EXISTS để chạy lại migration không tạo trùng.
INSERT INTO face_embeddings (student_id, embedding, angle)
SELECT s.student_id, s.face_vector, 'front'
FROM students s
WHERE s.face_vector IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM face_embeddings fe WHERE fe.student_id = s.student_id
  );

COMMIT;
