-- RESET DỮ LIỆU — giữ đúng tài khoản admin (ADMIN01), xóa tất cả còn lại.
-- ⚠️ KHÔNG ĐẢO NGƯỢC. Chạy: psql -d face_attendance -f database/reset_keep_admin.sql
-- Xóa theo thứ tự an toàn khóa ngoại (con trước, cha sau).

BEGIN;

-- Bảng phụ thuộc / log
DELETE FROM face_review_logs;
DELETE FROM face_images;
DELETE FROM face_embeddings;
DELETE FROM attendance_records;
DELETE FROM attendance_sessions;
DELETE FROM class_enrollments;
DELETE FROM registration_sessions;

-- Học vụ
DELETE FROM classes;
DELETE FROM courses;

-- Người dùng có hồ sơ
DELETE FROM students;
DELETE FROM cohorts;
DELETE FROM lecturers;

-- Chỉ giữ lại tài khoản admin gốc
DELETE FROM users WHERE id <> 'ADMIN01';

COMMIT;
