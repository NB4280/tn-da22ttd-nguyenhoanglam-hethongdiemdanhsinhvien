-- ============================================================
-- DỮ LIỆU MẪU (seed) cho hệ thống điểm danh khuôn mặt
-- Chạy SAU schema.sql:  psql -d face_attendance -f seed.sql
--
-- Mật khẩu (đã băm bằng bcrypt) để đăng nhập thử:
--   admin    / admin123
--   lecturer / lecturer123   (mã GV001)
--   student  / student123    (mã SV001)
-- ============================================================

-- Xóa dữ liệu cũ (giữ nguyên cấu trúc bảng). TRUNCATE ... CASCADE
-- để bỏ qua thứ tự khóa ngoại; RESTART IDENTITY reset các cột SERIAL.
TRUNCATE
  attendance_records,
  attendance_sessions,
  class_enrollments,
  classes,
  courses,
  students,
  lecturers,
  registration_sessions,
  users
  RESTART IDENTITY CASCADE;

-- ===== USERS (tài khoản đăng nhập) =====
INSERT INTO users (id, username, password_hash, role, status, created_at) VALUES
  ('ADMIN01', 'admin',    '$2a$10$fmjSfJC.HCrMu1u1J.q3sekRRYTLadbotiIiRK03wPlbC3.dAUVf2', 'admin',    'active', NOW()),
  ('GV001',   'lecturer', '$2a$10$sYkv.jhHelhxThX13./2neJnD1nq9veggJZZISTLeu7bhQ1HOZiue', 'lecturer', 'active', NOW()),
  ('SV001',   'student',  '$2a$10$EFG3ojv5gG7paDRMcwaFh.77wBcTY6/BQe0KY3tNhzwiu69RYv4tu', 'student',  'active', NOW());

-- ===== LECTURERS =====
INSERT INTO lecturers (lecturer_id, full_name, email, department) VALUES
  ('GV001', 'Nguyễn Văn A', 'gv.a@example.edu.vn', 'Công nghệ thông tin');

-- ===== COHORTS (lớp sinh hoạt + cố vấn) — phải có TRƯỚC students (FK) =====
INSERT INTO cohorts (class_name, advisor_id) VALUES
  ('CNTT-K15', 'GV001');

-- ===== STUDENTS =====
-- registration_status = 'not_registered': SV chưa quét khuôn mặt
-- lecturer_id (cố vấn) suy ra từ cohort 'CNTT-K15'
INSERT INTO students (student_id, full_name, class_name, lecturer_id, registration_status, updated_at) VALUES
  ('SV001', 'Trần Thị B', 'CNTT-K15', 'GV001', 'not_registered', NOW());

-- ===== COURSES =====
INSERT INTO courses (course_code, course_name, credits) VALUES
  ('IT001', 'Nhập môn lập trình', 3),
  ('IT002', 'Cơ sở dữ liệu',      3);

-- ===== CLASSES (lớp học phần) =====
INSERT INTO classes (class_code, course_code, lecturer_id, room, semester) VALUES
  ('IT001.01', 'IT001', 'GV001', 'A101', '2025-1'),
  ('IT002.01', 'IT002', 'GV001', 'B202', '2025-1');

-- ===== CLASS ENROLLMENTS (đăng ký lớp) =====
INSERT INTO class_enrollments (class_code, student_id, enrolled_at) VALUES
  ('IT001.01', 'SV001', NOW());

-- ===== REGISTRATION SESSIONS (đợt mở đăng ký khuôn mặt) =====
INSERT INTO registration_sessions (title, start_date, end_date, is_active) VALUES
  ('Đợt đăng ký khuôn mặt học kỳ 2025-1', NOW(), NOW() + INTERVAL '30 days', true);
