-- Migration 009 — Lưu bbox khuôn mặt cho mỗi ảnh đăng ký
-- Chạy: psql -d face_attendance -f database/migrations/009_face_image_bbox.sql
-- An toàn chạy lại (idempotent).
--
-- AI /extract đã trả về bbox [x1,y1,x2,y2] khi trích embedding nhưng trước đây bị bỏ.
-- Lưu lại để giao diện GV chỉ hiển thị VÙNG MẶT đã cắt, thay vì cả khung hình.

BEGIN;

ALTER TABLE face_images
  ADD COLUMN IF NOT EXISTS bbox JSONB;   -- [x1, y1, x2, y2] theo pixel ảnh gốc

COMMIT;
