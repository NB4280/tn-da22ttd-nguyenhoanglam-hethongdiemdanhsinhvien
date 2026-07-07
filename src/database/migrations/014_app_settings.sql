-- Migration 014 — Bảng cấu hình động (app_settings)
-- Chạy: psql -d face_attendance -f database/migrations/014_app_settings.sql
-- An toàn chạy lại (idempotent).
--
-- Cho phép admin chỉnh một số cấu hình lúc chạy mà không cần sửa .env/khởi động lại.
-- Hiện dùng cho: khung giờ được phép MỞ điểm danh (bật/tắt + số phút).
--   attendance_window_enabled       : 'true' | 'false'
--   attendance_open_early_minutes   : số phút mở sớm trước giờ bắt đầu
--   attendance_open_window_minutes  : độ dài khung mở tính từ giờ bắt đầu
-- Thiếu key → dùng mặc định từ .env (SESSION_OPEN_EARLY_MINUTES / SESSION_OPEN_WINDOW_MINUTES).

BEGIN;

CREATE TABLE IF NOT EXISTS app_settings (
  key        VARCHAR(50) PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

COMMIT;
