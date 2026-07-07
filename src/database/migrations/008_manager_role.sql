-- Migration 008 — Thêm vai trò 'manager' (Quản trị viên) cho users.role
-- Chạy: psql -d face_attendance -f database/migrations/008_manager_role.sql
-- An toàn chạy lại (idempotent).
--
-- Hệ thống 2 cấp quản trị:
--   admin   = Quản trị hệ thống (Super Admin) — quyền cao nhất, tạo được admin/manager
--   manager = Quản trị viên — quản lý GV/SV/lớp... nhưng KHÔNG quản lý tài khoản cấp quản trị

BEGIN;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('admin', 'manager', 'lecturer', 'student'));

COMMIT;
