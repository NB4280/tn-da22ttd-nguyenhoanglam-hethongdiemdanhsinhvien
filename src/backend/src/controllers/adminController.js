// Module Admin: tạo & quản lý tài khoản, môn học, lớp học phần.
// Tất cả endpoint ở đây yêu cầu quyền admin (đặt ở routes).
const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../config/db');
const { ROLES, USER_STATUS, REGISTRATION_STATUS } = require('../utils/constants');

// POST /api/admin/lecturers
// Body: { id, username, password, full_name, email, department }
// Tạo đồng thời users (role=lecturer) + lecturers trong 1 transaction.
async function createLecturer(req, res, next) {
  try {
    const { id, username, password, full_name, email, department } = req.body;
    if (!id || !username || !password || !full_name || !email || !department) {
      return res.status(400).json({
        message: 'Thiếu thông tin: id, username, password, full_name, email, department là bắt buộc',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự' });
    }

    const existed = await query('SELECT id FROM users WHERE id = $1 OR username = $2', [id, username]);
    if (existed.rows.length > 0) {
      return res.status(409).json({ message: 'id hoặc username đã tồn tại' });
    }

    // Email là UNIQUE trong bảng lecturers → kiểm tra trước để trả 409 rõ ràng (thay vì 500)
    const emailExisted = await query('SELECT lecturer_id FROM lecturers WHERE email = $1', [email]);
    if (emailExisted.rows.length > 0) {
      return res.status(409).json({ message: 'Email đã được sử dụng' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const lecturer = await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO users (id, username, password_hash, role, status, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [id, username, passwordHash, ROLES.LECTURER, USER_STATUS.ACTIVE]
      );
      const result = await client.query(
        `INSERT INTO lecturers (lecturer_id, full_name, email, department)
         VALUES ($1, $2, $3, $4)
         RETURNING lecturer_id, full_name, email, department`,
        [id, full_name, email, department]
      );
      return result.rows[0];
    });

    res.status(201).json({ message: 'Tạo tài khoản giảng viên thành công', lecturer });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/students
// Body: { id, username, password, full_name, class_name }
// class_name là lớp sinh hoạt (cohort) — cố vấn (lecturer_id) suy ra từ cohort.
// Tạo users (role=student) + students. Sinh viên bắt đầu ở trạng thái chưa quét khuôn mặt.
async function createStudent(req, res, next) {
  try {
    const { id, username, password, full_name, class_name } = req.body;
    if (!id || !username || !password || !full_name || !class_name) {
      return res.status(400).json({
        message: 'Thiếu thông tin: id, username, password, full_name, class_name là bắt buộc',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự' });
    }

    const existed = await query('SELECT id FROM users WHERE id = $1 OR username = $2', [id, username]);
    if (existed.rows.length > 0) {
      return res.status(409).json({ message: 'id hoặc username đã tồn tại' });
    }

    // Lớp sinh hoạt phải tồn tại; cố vấn (lecturer_id) lấy theo cohort
    const cohort = await query('SELECT advisor_id FROM cohorts WHERE class_name = $1', [class_name]);
    if (cohort.rows.length === 0) {
      return res.status(400).json({ message: 'Lớp sinh hoạt (class_name) không tồn tại. Hãy tạo lớp sinh hoạt trước.' });
    }
    const advisorId = cohort.rows[0].advisor_id;

    const passwordHash = await bcrypt.hash(password, 10);

    const student = await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO users (id, username, password_hash, role, status, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [id, username, passwordHash, ROLES.STUDENT, USER_STATUS.ACTIVE]
      );
      const result = await client.query(
        `INSERT INTO students (student_id, full_name, class_name, lecturer_id, registration_status, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         RETURNING student_id, full_name, class_name, lecturer_id, registration_status`,
        [id, full_name, class_name, advisorId, REGISTRATION_STATUS.NOT_REGISTERED]
      );
      return result.rows[0];
    });

    res.status(201).json({ message: 'Tạo tài khoản sinh viên thành công', student });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/users?role=student
async function listUsers(req, res, next) {
  try {
    const { role } = req.query;
    let sql = 'SELECT id, username, role, status, created_at FROM users';
    const params = [];
    if (role) {
      params.push(role);
      sql += ' WHERE role = $1';
    }
    sql += ' ORDER BY created_at DESC';
    const result = await query(sql, params);
    res.json({ count: result.rows.length, users: result.rows });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/users/:id/status
// Body: { status: 'active' | 'locked' }
async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!Object.values(USER_STATUS).includes(status)) {
      return res.status(400).json({
        message: `status không hợp lệ. Chỉ chấp nhận: ${Object.values(USER_STATUS).join(', ')}`,
      });
    }
    const result = await query(
      'UPDATE users SET status = $1 WHERE id = $2 RETURNING id, username, role, status',
      [status, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    res.json({ message: 'Cập nhật trạng thái thành công', user: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/courses
// Body: { course_code, course_name, credits }
async function createCourse(req, res, next) {
  try {
    const { course_code, course_name, credits } = req.body;
    if (!course_code || !course_name || credits == null) {
      return res.status(400).json({ message: 'Thiếu thông tin: course_code, course_name, credits' });
    }
    const existed = await query('SELECT course_code FROM courses WHERE course_code = $1', [course_code]);
    if (existed.rows.length > 0) {
      return res.status(409).json({ message: 'Mã môn học đã tồn tại' });
    }
    const result = await query(
      `INSERT INTO courses (course_code, course_name, credits)
       VALUES ($1, $2, $3) RETURNING *`,
      [course_code, course_name, credits]
    );
    res.status(201).json({ message: 'Tạo môn học thành công', course: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/classes
// Body: { class_code, course_code, lecturer_id, room, semester }
async function createClass(req, res, next) {
  try {
    const { class_code, course_code, lecturer_id, room, semester } = req.body;
    if (!class_code || !course_code || !lecturer_id || !room || !semester) {
      return res.status(400).json({
        message: 'Thiếu thông tin: class_code, course_code, lecturer_id, room, semester',
      });
    }
    const existed = await query('SELECT class_code FROM classes WHERE class_code = $1', [class_code]);
    if (existed.rows.length > 0) {
      return res.status(409).json({ message: 'Mã lớp học phần đã tồn tại' });
    }

    // Kiểm tra khóa ngoại tồn tại để trả 400 rõ ràng (thay vì 500 do FK violation)
    const [course, lecturer] = await Promise.all([
      query('SELECT course_code FROM courses WHERE course_code = $1', [course_code]),
      query('SELECT lecturer_id FROM lecturers WHERE lecturer_id = $1', [lecturer_id]),
    ]);
    if (course.rows.length === 0) {
      return res.status(400).json({ message: 'course_code không tồn tại' });
    }
    if (lecturer.rows.length === 0) {
      return res.status(400).json({ message: 'lecturer_id không tồn tại' });
    }

    const result = await query(
      `INSERT INTO classes (class_code, course_code, lecturer_id, room, semester)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [class_code, course_code, lecturer_id, room, semester]
    );
    res.status(201).json({ message: 'Tạo lớp học phần thành công', class: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/courses/:code — sửa môn học
// Body: { course_name, credits }  (course_code là khóa chính, không sửa)
async function updateCourse(req, res, next) {
  try {
    const { code } = req.params;
    const { course_name, credits } = req.body;
    if (!course_name || credits == null) {
      return res.status(400).json({ message: 'Thiếu thông tin: course_name, credits' });
    }
    if (Number(credits) < 1) {
      return res.status(400).json({ message: 'Số tín chỉ phải >= 1' });
    }
    const result = await query(
      `UPDATE courses SET course_name = $1, credits = $2 WHERE course_code = $3 RETURNING *`,
      [course_name, credits, code]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy môn học' });
    }
    res.json({ message: 'Cập nhật môn học thành công', course: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/admin/courses/:code — xóa môn học
// Chặn xóa nếu môn còn lớp học phần (tránh mất dữ liệu / vi phạm khóa ngoại).
async function deleteCourse(req, res, next) {
  try {
    const { code } = req.params;
    const used = await query('SELECT COUNT(*)::int AS n FROM classes WHERE course_code = $1', [code]);
    if (used.rows[0].n > 0) {
      return res.status(409).json({
        message: `Không thể xóa: môn học đang có ${used.rows[0].n} lớp học phần. Hãy xóa các lớp trước.`,
      });
    }
    const result = await query('DELETE FROM courses WHERE course_code = $1 RETURNING course_code', [code]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy môn học' });
    }
    res.json({ message: 'Đã xóa môn học' });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/courses — danh sách môn học (kèm số lớp)
async function listCourses(req, res, next) {
  try {
    const result = await query(
      `SELECT c.course_code, c.course_name, c.credits,
              COUNT(cl.class_code) AS class_count
       FROM courses c
       LEFT JOIN classes cl ON cl.course_code = c.course_code
       GROUP BY c.course_code, c.course_name, c.credits
       ORDER BY c.course_code`
    );
    res.json({
      count: result.rows.length,
      courses: result.rows.map((r) => ({ ...r, class_count: Number(r.class_count) })),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/lecturers — danh sách giảng viên (kèm số lớp phụ trách)
async function listLecturers(req, res, next) {
  try {
    const result = await query(
      `SELECT l.lecturer_id, l.full_name, l.email, l.department,
              u.status AS account_status,
              COUNT(cl.class_code) AS class_count
       FROM lecturers l
       JOIN users u ON l.lecturer_id = u.id
       LEFT JOIN classes cl ON cl.lecturer_id = l.lecturer_id
       GROUP BY l.lecturer_id, l.full_name, l.email, l.department, u.status
       ORDER BY l.full_name`
    );
    res.json({
      count: result.rows.length,
      lecturers: result.rows.map((r) => ({ ...r, class_count: Number(r.class_count) })),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/classes — danh sách lớp học phần (kèm môn, GV, sĩ số)
async function listClasses(req, res, next) {
  try {
    const result = await query(
      `SELECT cl.class_code, cl.course_code, co.course_name,
              cl.lecturer_id, l.full_name AS lecturer_name,
              cl.room, cl.semester,
              COUNT(ce.student_id) AS enrolled_count
       FROM classes cl
       JOIN courses co ON cl.course_code = co.course_code
       JOIN lecturers l ON cl.lecturer_id = l.lecturer_id
       LEFT JOIN class_enrollments ce ON ce.class_code = cl.class_code
       GROUP BY cl.class_code, cl.course_code, co.course_name, cl.lecturer_id, l.full_name, cl.room, cl.semester
       ORDER BY cl.class_code`
    );
    res.json({
      count: result.rows.length,
      classes: result.rows.map((r) => ({ ...r, enrolled_count: Number(r.enrolled_count) })),
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/classes/:code — sửa lớp học phần
// Body: { course_code, lecturer_id, room, semester }  (class_code là khóa chính, không sửa)
async function updateClass(req, res, next) {
  try {
    const { code } = req.params;
    const { course_code, lecturer_id, room, semester } = req.body;
    if (!course_code || !lecturer_id || !room || !semester) {
      return res.status(400).json({ message: 'Thiếu thông tin: course_code, lecturer_id, room, semester' });
    }
    // FK phải tồn tại
    const [co, lec] = await Promise.all([
      query('SELECT course_code FROM courses WHERE course_code = $1', [course_code]),
      query('SELECT lecturer_id FROM lecturers WHERE lecturer_id = $1', [lecturer_id]),
    ]);
    if (co.rows.length === 0) return res.status(400).json({ message: 'Môn học không tồn tại' });
    if (lec.rows.length === 0) return res.status(400).json({ message: 'Giảng viên không tồn tại' });

    const result = await query(
      `UPDATE classes SET course_code = $1, lecturer_id = $2, room = $3, semester = $4
       WHERE class_code = $5 RETURNING *`,
      [course_code, lecturer_id, room, semester, code]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp học phần' });
    }
    res.json({ message: 'Cập nhật lớp học phần thành công', class: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/admin/classes/:code — xóa lớp học phần
// Chặn xóa nếu lớp còn ghi danh hoặc buổi điểm danh (bảo toàn dữ liệu điểm danh).
async function deleteClass(req, res, next) {
  try {
    const { code } = req.params;
    const [enr, sess] = await Promise.all([
      query('SELECT COUNT(*)::int AS n FROM class_enrollments WHERE class_code = $1', [code]),
      query('SELECT COUNT(*)::int AS n FROM attendance_sessions WHERE class_code = $1', [code]),
    ]);
    if (enr.rows[0].n > 0 || sess.rows[0].n > 0) {
      return res.status(409).json({
        message: `Không thể xóa: lớp đang có ${enr.rows[0].n} sinh viên ghi danh và ${sess.rows[0].n} buổi điểm danh. Hãy gỡ ghi danh / xóa buổi trước.`,
      });
    }
    const result = await query('DELETE FROM classes WHERE class_code = $1 RETURNING class_code', [code]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp học phần' });
    }
    res.json({ message: 'Đã xóa lớp học phần' });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/students — danh sách sinh viên (lọc theo lecturer_id / registration_status)
async function listStudents(req, res, next) {
  try {
    const { lecturer_id, registration_status } = req.query;
    let sql = `
      SELECT s.student_id, s.full_name, s.class_name, s.lecturer_id,
             s.registration_status, u.username, u.status AS account_status
      FROM students s
      JOIN users u ON s.student_id = u.id`;
    const params = [];
    const conds = [];
    if (lecturer_id) { params.push(lecturer_id); conds.push(`s.lecturer_id = $${params.length}`); }
    if (registration_status) { params.push(registration_status); conds.push(`s.registration_status = $${params.length}`); }
    if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
    sql += ' ORDER BY s.full_name';

    const result = await query(sql, params);
    res.json({ count: result.rows.length, students: result.rows });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/lecturers/bulk
// Body: { lecturers: [{ id, username, password, full_name, email, department }, ...] }
// Tạo từng GV trong transaction RIÊNG để 1 dòng lỗi không làm hỏng các dòng khác.
async function createBulkLecturers(req, res, next) {
  try {
    const { lecturers } = req.body;
    if (!Array.isArray(lecturers) || lecturers.length === 0) {
      return res.status(400).json({ message: 'lecturers phải là mảng và không được rỗng' });
    }

    const created = [];
    const errors = [];

    for (let i = 0; i < lecturers.length; i++) {
      const row = lecturers[i] || {};
      const id = String(row.id ?? '').trim();
      const username = String(row.username ?? '').trim();
      const password = String(row.password ?? '');
      const full_name = String(row.full_name ?? '').trim();
      const email = String(row.email ?? '').trim();
      const department = String(row.department ?? '').trim();

      try {
        if (!id || !username || !password || !full_name || !email || !department) {
          throw new Error('Thiếu trường bắt buộc (id, username, password, full_name, email, department)');
        }
        if (password.length < 6) throw new Error('Mật khẩu phải có ít nhất 6 ký tự');

        const existed = await query('SELECT id FROM users WHERE id = $1 OR username = $2', [id, username]);
        if (existed.rows.length > 0) throw new Error('id hoặc username đã tồn tại');

        const passwordHash = await bcrypt.hash(password, 10);
        await withTransaction(async (client) => {
          await client.query(
            `INSERT INTO users (id, username, password_hash, role, status, created_at)
             VALUES ($1, $2, $3, $4, $5, NOW())`,
            [id, username, passwordHash, ROLES.LECTURER, USER_STATUS.ACTIVE]
          );
          await client.query(
            `INSERT INTO lecturers (lecturer_id, full_name, email, department) VALUES ($1, $2, $3, $4)`,
            [id, full_name, email, department]
          );
        });
        created.push({ id, username });
      } catch (e) {
        errors.push({ row: i + 1, id: id || null, reason: e.message });
      }
    }

    res.status(201).json({
      message: `Tạo thành công ${created.length}/${lecturers.length} giảng viên`,
      created_count: created.length,
      created,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/students/bulk
// Body: { students: [{ id, username, password, full_name, class_name, lecturer_id? }, ...] }
async function createBulkStudents(req, res, next) {
  try {
    const { students } = req.body;
    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ message: 'students phải là mảng và không được rỗng' });
    }

    // Lấy trước map cohort (class_name → advisor_id) để suy ra cố vấn nhanh
    const cohortRows = await query('SELECT class_name, advisor_id FROM cohorts');
    const cohortMap = new Map(cohortRows.rows.map((r) => [r.class_name, r.advisor_id]));

    const created = [];
    const errors = [];

    for (let i = 0; i < students.length; i++) {
      const row = students[i] || {};
      const id = String(row.id ?? '').trim();
      const username = String(row.username ?? '').trim();
      const password = String(row.password ?? '');
      const full_name = String(row.full_name ?? '').trim();
      const class_name = String(row.class_name ?? '').trim();

      try {
        if (!id || !username || !password || !full_name || !class_name) {
          throw new Error('Thiếu trường bắt buộc (id, username, password, full_name, class_name)');
        }
        if (password.length < 6) throw new Error('Mật khẩu phải có ít nhất 6 ký tự');
        if (!cohortMap.has(class_name)) {
          throw new Error(`Lớp sinh hoạt "${class_name}" không tồn tại (hãy tạo lớp sinh hoạt trước)`);
        }
        const advisorId = cohortMap.get(class_name);

        const existed = await query('SELECT id FROM users WHERE id = $1 OR username = $2', [id, username]);
        if (existed.rows.length > 0) throw new Error('id hoặc username đã tồn tại');

        const passwordHash = await bcrypt.hash(password, 10);
        await withTransaction(async (client) => {
          await client.query(
            `INSERT INTO users (id, username, password_hash, role, status, created_at)
             VALUES ($1, $2, $3, $4, $5, NOW())`,
            [id, username, passwordHash, ROLES.STUDENT, USER_STATUS.ACTIVE]
          );
          await client.query(
            `INSERT INTO students (student_id, full_name, class_name, lecturer_id, registration_status, updated_at)
             VALUES ($1, $2, $3, $4, $5, NOW())`,
            [id, full_name, class_name, advisorId, REGISTRATION_STATUS.NOT_REGISTERED]
          );
        });
        created.push({ id, username });
      } catch (e) {
        errors.push({ row: i + 1, id: id || null, reason: e.message });
      }
    }

    res.status(201).json({
      message: `Tạo thành công ${created.length}/${students.length} sinh viên`,
      created_count: created.length,
      created,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/classes/bulk
// Body: { classes: [{ class_code, course_code, lecturer_id, room, semester }, ...] }
async function createBulkClasses(req, res, next) {
  try {
    const { classes } = req.body;
    if (!Array.isArray(classes) || classes.length === 0) {
      return res.status(400).json({ message: 'classes phải là mảng và không được rỗng' });
    }

    // Lấy trước các tập hợp lệ để kiểm tra nhanh
    const [courseRows, lecRows, classRows] = await Promise.all([
      query('SELECT course_code FROM courses'),
      query('SELECT lecturer_id FROM lecturers'),
      query('SELECT class_code FROM classes'),
    ]);
    const courseSet = new Set(courseRows.rows.map((r) => r.course_code));
    const lecSet = new Set(lecRows.rows.map((r) => r.lecturer_id));
    const existSet = new Set(classRows.rows.map((r) => r.class_code));
    const seen = new Set(); // chống trùng ngay trong file

    const created = [];
    const errors = [];

    for (let i = 0; i < classes.length; i++) {
      const row = classes[i] || {};
      const class_code = String(row.class_code ?? '').trim();
      const course_code = String(row.course_code ?? '').trim();
      const lecturer_id = String(row.lecturer_id ?? '').trim();
      const room = String(row.room ?? '').trim();
      const semester = String(row.semester ?? '').trim();

      try {
        if (!class_code || !course_code || !lecturer_id || !room || !semester) {
          throw new Error('Thiếu trường bắt buộc (class_code, course_code, lecturer_id, room, semester)');
        }
        if (!courseSet.has(course_code)) throw new Error(`Môn học "${course_code}" không tồn tại`);
        if (!lecSet.has(lecturer_id)) throw new Error(`Giảng viên "${lecturer_id}" không tồn tại`);
        if (existSet.has(class_code) || seen.has(class_code)) throw new Error('Mã lớp đã tồn tại');

        await query(
          `INSERT INTO classes (class_code, course_code, lecturer_id, room, semester)
           VALUES ($1, $2, $3, $4, $5)`,
          [class_code, course_code, lecturer_id, room, semester]
        );
        seen.add(class_code);
        created.push({ id: class_code, class_code });
      } catch (e) {
        errors.push({ row: i + 1, id: class_code || null, class_code: class_code || null, reason: e.message });
      }
    }

    res.status(201).json({
      message: `Tạo thành công ${created.length}/${classes.length} lớp học phần`,
      created_count: created.length,
      created,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createLecturer,
  createStudent,
  createBulkLecturers,
  createBulkStudents,
  listUsers,
  updateUserStatus,
  createCourse,
  updateCourse,
  deleteCourse,
  createClass,
  updateClass,
  deleteClass,
  createBulkClasses,
  listCourses,
  listLecturers,
  listClasses,
  listStudents,
};
