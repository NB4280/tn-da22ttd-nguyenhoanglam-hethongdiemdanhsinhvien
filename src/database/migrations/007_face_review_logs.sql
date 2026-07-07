-- Migration 007 — Nhật ký duyệt khuôn mặt (audit log)
-- Dùng cho DB ĐANG CHẠY (đã có dữ liệu). KHÔNG xóa bảng như schema.sql.
-- Chạy: psql -d face_attendance -f database/migrations/007_face_review_logs.sql
-- An toàn chạy lại nhiều lần (idempotent).
--
-- Trước đây students.approved_by bị GHI ĐÈ mỗi lần duyệt, reject set NULL →
-- mất lịch sử "ai duyệt/từ chối, khi nào, vì sao". Bảng này lưu vết mỗi lần
-- GV duyệt (approve) hoặc từ chối (reject) 1 SV, kèm lý do.

BEGIN;

CREATE TABLE IF NOT EXISTS face_review_logs (
  log_id      SERIAL PRIMARY KEY,
  student_id  VARCHAR(20) NOT NULL,
  lecturer_id VARCHAR(20) NOT NULL,
  action      VARCHAR(20) NOT NULL,      -- 'approve' | 'reject'
  note        TEXT,                       -- lý do (khi reject)
  created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (student_id)  REFERENCES students(student_id)   ON DELETE CASCADE,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(lecturer_id)
);

CREATE INDEX IF NOT EXISTS idx_review_logs_student ON face_review_logs(student_id, created_at DESC);

COMMIT;
