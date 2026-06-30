-- Migration 001 — Hardening: chống trùng, CHECK constraint, default, index
-- Dùng cho DB ĐANG CHẠY (đã có dữ liệu). KHÔNG xóa bảng như schema.sql.
-- Chạy: psql -d face_attendance -f database/migrations/001_hardening.sql
-- An toàn chạy lại nhiều lần (idempotent ở mức hợp lý).

BEGIN;

-- ─── 1. Dọn dữ liệu trùng TRƯỚC khi thêm UNIQUE (nếu không sẽ lỗi) ───────────

-- Điểm danh trùng (giữ bản ghi record_id nhỏ nhất cho mỗi session+student)
DELETE FROM attendance_records a
USING attendance_records b
WHERE a.session_id = b.session_id
  AND a.student_id = b.student_id
  AND a.record_id  > b.record_id;

-- Ghi danh trùng (giữ enrollment_id nhỏ nhất cho mỗi class+student)
DELETE FROM class_enrollments a
USING class_enrollments b
WHERE a.class_code = b.class_code
  AND a.student_id = b.student_id
  AND a.enrollment_id > b.enrollment_id;

-- ─── 2. Điền giá trị mặc định cho các cột đang NULL ──────────────────────────
UPDATE users               SET status = 'active'            WHERE status IS NULL;
UPDATE users               SET created_at = NOW()           WHERE created_at IS NULL;
UPDATE students            SET registration_status = 'not_registered' WHERE registration_status IS NULL;
UPDATE class_enrollments   SET enrolled_at = NOW()          WHERE enrolled_at IS NULL;
UPDATE attendance_sessions SET late_threshold = 15          WHERE late_threshold IS NULL;
UPDATE attendance_sessions SET is_active = false            WHERE is_active IS NULL;
UPDATE attendance_records  SET is_modified = false          WHERE is_modified IS NULL;
UPDATE registration_sessions SET is_active = false          WHERE is_active IS NULL;

-- ─── 3. UNIQUE constraint (chống trùng atomic) ──────────────────────────────
ALTER TABLE attendance_records
  ADD CONSTRAINT uq_att_records_session_student UNIQUE (session_id, student_id);
ALTER TABLE class_enrollments
  ADD CONSTRAINT uq_enrollments_class_student UNIQUE (class_code, student_id);

-- ─── 4. CHECK + DEFAULT + NOT NULL ──────────────────────────────────────────
ALTER TABLE users
  ALTER COLUMN status SET DEFAULT 'active',
  ALTER COLUMN status SET NOT NULL,
  ALTER COLUMN created_at SET DEFAULT NOW(),
  ALTER COLUMN created_at SET NOT NULL,
  ADD CONSTRAINT chk_users_role   CHECK (role IN ('admin', 'lecturer', 'student')),
  ADD CONSTRAINT chk_users_status CHECK (status IN ('active', 'locked'));

ALTER TABLE students
  ALTER COLUMN registration_status SET DEFAULT 'not_registered',
  ALTER COLUMN registration_status SET NOT NULL,
  ADD CONSTRAINT chk_students_reg_status
    CHECK (registration_status IN ('not_registered', 'pending', 'approved', 'rejected'));

ALTER TABLE attendance_sessions
  ALTER COLUMN late_threshold SET DEFAULT 15,
  ALTER COLUMN is_active SET DEFAULT false;

ALTER TABLE attendance_records
  ALTER COLUMN is_modified SET DEFAULT false,
  ADD CONSTRAINT chk_att_records_status CHECK (status IN ('present', 'late', 'absent'));

ALTER TABLE registration_sessions
  ALTER COLUMN is_active SET DEFAULT false;

-- ─── 5. Index ───────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_students_lecturer   ON students(lecturer_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_class   ON class_enrollments(class_code);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON class_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_att_sessions_class  ON attendance_sessions(class_code);
CREATE INDEX IF NOT EXISTS idx_att_records_session ON attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_att_records_student ON attendance_records(student_id);

COMMIT;
