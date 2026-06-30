-- Migration 004 — Số tiết cho mỗi buổi học (phục vụ cấm thi theo tín chỉ)
-- Chạy: psql -d face_attendance -f database/migrations/004_session_periods.sql
-- An toàn chạy lại (idempotent).
--
-- Cấm thi tính theo TIẾT: tổng tiết học phần = tín chỉ × 15; tiết vắng = số buổi
-- vắng × số tiết/buổi. Mỗi buổi cần biết số tiết của nó (mặc định 3).

BEGIN;

ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS periods INT NOT NULL DEFAULT 3;

COMMIT;
