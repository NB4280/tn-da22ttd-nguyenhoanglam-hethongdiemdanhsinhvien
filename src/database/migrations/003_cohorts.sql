-- Migration 003 — Lớp sinh hoạt (cohort) + cố vấn học tập
-- Chạy: psql -d face_attendance -f database/migrations/003_cohorts.sql
-- An toàn chạy lại nhiều lần (idempotent).
--
-- Trước đây cố vấn lưu lẻ trên từng SV (students.lecturer_id) → 2 SV cùng lớp có
-- thể bị gán khác cố vấn. Nay tách bảng `cohorts`: mỗi lớp sinh hoạt 1 cố vấn.
-- students.lecturer_id VẪN GIỮ (denormalized, suy ra từ cohort) để không phá vỡ
-- logic duyệt mặt/pending hiện có. students.class_name trở thành FK tới cohorts.

BEGIN;

-- ─── 1. Bảng lớp sinh hoạt ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cohorts (
  class_name VARCHAR(50) PRIMARY KEY,   -- mã/nhãn lớp sinh hoạt, vd 'CNTT-K15'
  advisor_id VARCHAR(20),               -- cố vấn học tập (NULL = chưa gán)
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (advisor_id) REFERENCES lecturers(lecturer_id)
);

CREATE INDEX IF NOT EXISTS idx_cohorts_advisor ON cohorts(advisor_id);

-- ─── 2. Backfill: tạo cohort từ các class_name đang có trong students ─────────
-- advisor lấy theo lecturer_id hiện tại (MIN nếu 1 lớp lỡ có nhiều GV khác nhau).
INSERT INTO cohorts (class_name, advisor_id)
SELECT class_name, MIN(lecturer_id)
FROM students
GROUP BY class_name
ON CONFLICT (class_name) DO NOTHING;

-- ─── 3. Đồng bộ students.lecturer_id = cố vấn của cohort ─────────────────────
UPDATE students s
SET lecturer_id = c.advisor_id
FROM cohorts c
WHERE s.class_name = c.class_name
  AND s.lecturer_id IS DISTINCT FROM c.advisor_id;

-- ─── 4. FK students.class_name → cohorts (guard để idempotent) ───────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_students_cohort') THEN
    ALTER TABLE students
      ADD CONSTRAINT fk_students_cohort
      FOREIGN KEY (class_name) REFERENCES cohorts(class_name);
  END IF;
END $$;

COMMIT;
