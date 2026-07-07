-- Migration 011 — Đánh dấu phiên đã từng được GV mở (was_opened)
-- Chạy: psql -d face_attendance -f database/migrations/011_session_was_opened.sql
-- An toàn chạy lại (idempotent).
--
-- Dùng cho thời khóa biểu SINH VIÊN: phân biệt "GV không mở phiên" (xám) với
-- "SV vắng dù buổi có diễn ra" (đỏ). is_active chỉ cho biết ĐANG mở; cần cờ riêng
-- để biết buổi ĐÃ TỪNG mở.

BEGIN;

ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS was_opened BOOLEAN NOT NULL DEFAULT false;

-- Backfill: buổi đang mở, hoặc đã có bất kỳ bản ghi điểm danh nào → chắc chắn đã mở.
UPDATE attendance_sessions
SET was_opened = true
WHERE is_active = true
   OR session_id IN (SELECT DISTINCT session_id FROM attendance_records);

COMMIT;
