-- Migration 010 — Nhãn phiên điểm danh (VD "Sáng · Đầu buổi")
-- Chạy: psql -d face_attendance -f database/migrations/010_session_label.sql
-- An toàn chạy lại (idempotent).
--
-- Admin lên lịch theo BUỔI (Sáng/Chiều); mỗi buổi tự tạo 2 phiên (đầu + cuối).
-- Cột label để hiển thị phiên cho admin & giảng viên.

BEGIN;

ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS label VARCHAR(50);

COMMIT;
