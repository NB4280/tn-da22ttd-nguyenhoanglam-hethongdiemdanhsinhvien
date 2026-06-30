-- XÓA nếu đã tồn tại
DROP TABLE IF EXISTS face_embeddings CASCADE;
DROP TABLE IF EXISTS attendance_records CASCADE;
DROP TABLE IF EXISTS attendance_sessions CASCADE;
DROP TABLE IF EXISTS class_enrollments CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS cohorts CASCADE;
DROP TABLE IF EXISTS lecturers CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS registration_sessions CASCADE;

-- TẠO BẢNG
CREATE TABLE users (
  id VARCHAR(20) PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'lecturer', 'student')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE lecturers (
  lecturer_id VARCHAR(20) PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  department VARCHAR(100) NOT NULL
);

-- Lớp sinh hoạt (cohort): mỗi lớp có 1 cố vấn học tập chịu trách nhiệm duyệt mặt SV.
CREATE TABLE cohorts (
  class_name VARCHAR(50) PRIMARY KEY,   -- mã/nhãn lớp sinh hoạt, vd 'CNTT-K15'
  advisor_id VARCHAR(20),               -- cố vấn học tập (NULL = chưa gán)
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (advisor_id) REFERENCES lecturers(lecturer_id)
);

CREATE TABLE students (
  student_id VARCHAR(20) PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  class_name VARCHAR(50) NOT NULL,
  lecturer_id VARCHAR(20),
  avatar_url TEXT,
  face_vector JSONB,  -- DEPRECATED: embedding khuôn mặt giờ lưu ở bảng face_embeddings (đa góc). Giữ lại để rollback.
  registration_status VARCHAR(20) NOT NULL DEFAULT 'not_registered'
    CHECK (registration_status IN ('not_registered', 'pending', 'approved', 'rejected')),
  approved_by VARCHAR(20),
  updated_at TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES users(id),
  FOREIGN KEY (class_name) REFERENCES cohorts(class_name),
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(lecturer_id),
  FOREIGN KEY (approved_by) REFERENCES users(id)
);

CREATE TABLE courses (
  course_code VARCHAR(20) PRIMARY KEY,
  course_name VARCHAR(150) NOT NULL,
  credits INT NOT NULL
);

CREATE TABLE classes (
  class_code VARCHAR(20) PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL,
  lecturer_id VARCHAR(20) NOT NULL,
  room VARCHAR(50) NOT NULL,
  semester VARCHAR(20) NOT NULL,
  FOREIGN KEY (course_code) REFERENCES courses(course_code),
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(lecturer_id)
);

CREATE TABLE class_enrollments (
  enrollment_id SERIAL PRIMARY KEY,
  class_code VARCHAR(20) NOT NULL,
  student_id VARCHAR(20) NOT NULL,
  enrolled_at TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (class_code) REFERENCES classes(class_code),
  FOREIGN KEY (student_id) REFERENCES students(student_id),
  UNIQUE (class_code, student_id)  -- chống ghi danh trùng 1 SV vào cùng 1 lớp
);

CREATE TABLE attendance_sessions (
  session_id SERIAL PRIMARY KEY,
  class_code VARCHAR(20) NOT NULL,
  session_date DATE NOT NULL,
  start_time TIMESTAMP NOT NULL,
  late_threshold INT NOT NULL DEFAULT 15,
  periods INT NOT NULL DEFAULT 3,        -- số tiết của buổi (dùng tính cấm thi theo tín chỉ)
  is_active BOOLEAN NOT NULL DEFAULT false,
  FOREIGN KEY (class_code) REFERENCES classes(class_code)
);

CREATE TABLE attendance_records (
  record_id SERIAL PRIMARY KEY,
  session_id INT NOT NULL,
  student_id VARCHAR(20) NOT NULL,
  check_in_time TIMESTAMP,
  status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'late', 'absent')),
  is_modified BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  FOREIGN KEY (session_id) REFERENCES attendance_sessions(session_id),
  FOREIGN KEY (student_id) REFERENCES students(student_id),
  UNIQUE (session_id, student_id)  -- chống điểm danh trùng (1 SV / 1 buổi)
);

CREATE TABLE registration_sessions (
  reg_session_id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  start_date TIMESTAMP NOT NULL,
  end_date TIMESTAMP NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT false
);

-- Embedding khuôn mặt sinh viên (đa góc): 1 SV → nhiều dòng, mỗi góc 1 vector 512-D.
-- Điểm danh so khớp với TẤT CẢ vector của SV rồi lấy điểm cao nhất (MAX cosine).
CREATE TABLE face_embeddings (
  embedding_id SERIAL PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  embedding JSONB NOT NULL,            -- 1 vector 512-D (InsightFace, đã normalize)
  angle VARCHAR(20),                   -- 'front' | 'left' | 'right' | 'up' | 'down'
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

-- ===== INDEX (tăng tốc tra cứu theo khóa ngoại) =====
CREATE INDEX idx_students_lecturer        ON students(lecturer_id);
CREATE INDEX idx_cohorts_advisor          ON cohorts(advisor_id);
CREATE INDEX idx_enrollments_class        ON class_enrollments(class_code);
CREATE INDEX idx_enrollments_student      ON class_enrollments(student_id);
CREATE INDEX idx_att_sessions_class       ON attendance_sessions(class_code);
CREATE INDEX idx_att_records_session      ON attendance_records(session_id);
CREATE INDEX idx_att_records_student      ON attendance_records(student_id);
CREATE INDEX idx_face_embeddings_student  ON face_embeddings(student_id);