-- Migration 013 — Nhật ký hoạt động (audit log) cho admin
-- Chạy: psql -d face_attendance -f database/migrations/013_activity_logs.sql
-- An toàn chạy lại (idempotent).
--
-- Ghi lại các thao tác quản trị quan trọng: tạo/khóa tài khoản, tạo/xóa lớp-môn-cohort,
-- tạo/xóa buổi, mở/đóng phiên, đợt đăng ký, đăng nhập, đổi mật khẩu, duyệt/từ chối mặt.
-- Lưu kèm actor_name/role tại thời điểm ghi để giữ vết kể cả khi tài khoản bị xóa.

BEGIN;

CREATE TABLE IF NOT EXISTS activity_logs (
  log_id      SERIAL PRIMARY KEY,
  actor_id    VARCHAR(20),               -- users.id người thực hiện
  actor_name  VARCHAR(100),              -- username/tên tại thời điểm ghi
  actor_role  VARCHAR(20),
  action      VARCHAR(50) NOT NULL,      -- 'create_account' | 'lock_account' | 'open_session' | ...
  entity_type VARCHAR(30),               -- 'user' | 'class' | 'course' | 'cohort' | 'session' | ...
  entity_id   VARCHAR(50),
  detail      TEXT,                      -- mô tả người đọc được
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action  ON activity_logs(action);

COMMIT;
