-- Migration 012 — Bắt buộc đổi mật khẩu lần đăng nhập đầu
-- Chạy: psql -d face_attendance -f database/migrations/012_must_change_password.sql
-- An toàn chạy lại (idempotent).
--
-- Tài khoản do admin cấp có mật khẩu mặc định → buộc người dùng đổi ở lần đăng nhập
-- đầu tiên. Cờ tắt (false) sau khi đổi mật khẩu thành công.

BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false;

-- Backfill: tài khoản SV & GV hiện có đều dùng mật khẩu admin cấp → buộc đổi.
-- Admin/manager giữ nguyên (false) để không tự khóa quản trị.
UPDATE users SET must_change_password = true WHERE role IN ('student', 'lecturer');

COMMIT;
