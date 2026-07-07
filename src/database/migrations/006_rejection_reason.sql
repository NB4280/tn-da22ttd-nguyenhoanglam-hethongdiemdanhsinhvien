-- Migration 006 — Lưu lý do khi giảng viên từ chối đăng ký khuôn mặt
-- Chạy: psql -d face_attendance -f database/migrations/006_rejection_reason.sql
-- An toàn chạy lại (idempotent).
--
-- Trước đây rejectStudent nhận `note` (lý do) nhưng KHÔNG lưu → SV quét lại "mù",
-- không biết vì sao bị từ chối. Cột này lưu lý do để hiển thị cho SV.
-- Xóa (về NULL) khi SV quét lại (pending) hoặc khi được duyệt.

BEGIN;

ALTER TABLE students
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

COMMIT;
