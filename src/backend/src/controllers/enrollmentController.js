// Module Enrollment: quản lý ghi danh sinh viên vào lớp học phần
const { query, withTransaction } = require('../config/db');

// POST /api/admin/enrollments
// Body: { class_code, student_id }
// Ghi danh 1 sinh viên vào 1 lớp học phần
async function createEnrollment(req, res, next) {
  try {
    const { class_code, student_id } = req.body;
    if (!class_code || !student_id) {
      return res.status(400).json({
        message: 'Thiếu thông tin: class_code và student_id là bắt buộc',
      });
    }

    // Kiểm tra lớp học phần tồn tại
    const classExists = await query('SELECT class_code FROM classes WHERE class_code = $1', [class_code]);
    if (classExists.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp học phần' });
    }

    // Kiểm tra sinh viên tồn tại
    const studentExists = await query('SELECT student_id FROM students WHERE student_id = $1', [student_id]);
    if (studentExists.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên' });
    }

    // Kiểm tra đã ghi danh chưa
    const enrolled = await query(
      'SELECT enrollment_id FROM class_enrollments WHERE class_code = $1 AND student_id = $2',
      [class_code, student_id]
    );
    if (enrolled.rows.length > 0) {
      return res.status(409).json({ message: 'Sinh viên đã được ghi danh vào lớp này' });
    }

    // Tạo ghi danh mới
    const result = await query(
      `INSERT INTO class_enrollments (class_code, student_id, enrolled_at)
       VALUES ($1, $2, NOW())
       RETURNING enrollment_id, class_code, student_id, enrolled_at`,
      [class_code, student_id]
    );

    res.status(201).json({
      message: 'Ghi danh sinh viên thành công',
      enrollment: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/enrollments/bulk
// Body: { class_code, student_ids: ["SV001", "SV002", ...] }
// Ghi danh nhiều sinh viên vào 1 lớp cùng lúc
async function createBulkEnrollments(req, res, next) {
  try {
    const { class_code, student_ids } = req.body;
    if (!class_code || !Array.isArray(student_ids) || student_ids.length === 0) {
      return res.status(400).json({
        message: 'Thiếu thông tin: class_code và student_ids (array) là bắt buộc',
      });
    }

    // Kiểm tra lớp học phần tồn tại
    const classExists = await query('SELECT class_code FROM classes WHERE class_code = $1', [class_code]);
    if (classExists.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp học phần' });
    }

    const enrolled = [];
    const errors = [];

    await withTransaction(async (client) => {
      for (const student_id of student_ids) {
        try {
          // Kiểm tra sinh viên tồn tại
          const studentExists = await client.query(
            'SELECT student_id FROM students WHERE student_id = $1',
            [student_id]
          );
          if (studentExists.rows.length === 0) {
            errors.push({ student_id, reason: 'Không tìm thấy sinh viên' });
            continue;
          }

          // Kiểm tra đã ghi danh chưa
          const alreadyEnrolled = await client.query(
            'SELECT enrollment_id FROM class_enrollments WHERE class_code = $1 AND student_id = $2',
            [class_code, student_id]
          );
          if (alreadyEnrolled.rows.length > 0) {
            errors.push({ student_id, reason: 'Đã được ghi danh' });
            continue;
          }

          // Ghi danh
          const result = await client.query(
            `INSERT INTO class_enrollments (class_code, student_id, enrolled_at)
             VALUES ($1, $2, NOW())
             RETURNING enrollment_id, class_code, student_id, enrolled_at`,
            [class_code, student_id]
          );
          enrolled.push(result.rows[0]);
        } catch (err) {
          errors.push({ student_id, reason: err.message });
        }
      }
    });

    res.status(201).json({
      message: `Ghi danh thành công ${enrolled.length}/${student_ids.length} sinh viên`,
      enrolled,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/classes/:code/students
// Lấy danh sách sinh viên trong 1 lớp học phần
async function getClassStudents(req, res, next) {
  try {
    const { code } = req.params;

    // Kiểm tra lớp tồn tại
    const classInfo = await query(
      `SELECT c.*, co.course_name, l.full_name as lecturer_name
       FROM classes c
       JOIN courses co ON c.course_code = co.course_code
       JOIN lecturers l ON c.lecturer_id = l.lecturer_id
       WHERE c.class_code = $1`,
      [code]
    );
    if (classInfo.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp học phần' });
    }

    // Lấy danh sách sinh viên
    const students = await query(
      `SELECT 
         ce.enrollment_id,
         ce.enrolled_at,
         s.student_id,
         s.full_name,
         s.class_name,
         s.registration_status,
         u.status as account_status
       FROM class_enrollments ce
       JOIN students s ON ce.student_id = s.student_id
       JOIN users u ON s.student_id = u.id
       WHERE ce.class_code = $1
       ORDER BY s.full_name`,
      [code]
    );

    res.json({
      class: classInfo.rows[0],
      student_count: students.rows.length,
      students: students.rows,
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/admin/enrollments/:id
// Hủy ghi danh (xóa sinh viên khỏi lớp)
async function deleteEnrollment(req, res, next) {
  try {
    const { id } = req.params;

    const result = await query(
      `DELETE FROM class_enrollments 
       WHERE enrollment_id = $1
       RETURNING enrollment_id, class_code, student_id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi ghi danh' });
    }

    res.json({
      message: 'Hủy ghi danh thành công',
      enrollment: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/enrollments/student/:id
// Lấy danh sách lớp mà 1 sinh viên đã đăng ký
async function getStudentEnrollments(req, res, next) {
  try {
    const { id } = req.params;

    // Kiểm tra sinh viên tồn tại
    const studentInfo = await query(
      `SELECT s.*, u.username, u.status
       FROM students s
       JOIN users u ON s.student_id = u.id
       WHERE s.student_id = $1`,
      [id]
    );
    if (studentInfo.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên' });
    }

    // Lấy danh sách lớp đã đăng ký
    const enrollments = await query(
      `SELECT 
         ce.enrollment_id,
         ce.enrolled_at,
         c.class_code,
         c.room,
         c.semester,
         co.course_code,
         co.course_name,
         co.credits,
         l.full_name as lecturer_name
       FROM class_enrollments ce
       JOIN classes c ON ce.class_code = c.class_code
       JOIN courses co ON c.course_code = co.course_code
       JOIN lecturers l ON c.lecturer_id = l.lecturer_id
       WHERE ce.student_id = $1
       ORDER BY c.semester DESC, co.course_name`,
      [id]
    );

    res.json({
      student: studentInfo.rows[0],
      enrollment_count: enrollments.rows.length,
      enrollments: enrollments.rows,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/enrollments/import
// Body: { class_code, students: [{ student_id }, ...] }  (rows từ file Excel)
// Ghi danh hàng loạt theo mã SV. Trả về shape mà BulkAccountImport (FE) mong đợi:
//   { message, created_count, created: [{id}], errors: [{row, id, reason}] }
async function importClassStudents(req, res, next) {
  try {
    const { class_code, students } = req.body;
    if (!class_code || !Array.isArray(students) || students.length === 0) {
      return res.status(400).json({
        message: 'Thiếu thông tin: class_code và students (mảng) là bắt buộc',
      });
    }

    const classExists = await query('SELECT class_code FROM classes WHERE class_code = $1', [class_code]);
    if (classExists.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp học phần' });
    }

    const created = [];
    const errors = [];

    await withTransaction(async (client) => {
      for (let i = 0; i < students.length; i++) {
        const student_id = String(students[i]?.student_id ?? '').trim();
        const rowNum = i + 1;
        try {
          if (!student_id) {
            errors.push({ row: rowNum, id: null, reason: 'Thiếu mã sinh viên (student_id)' });
            continue;
          }
          const studentExists = await client.query(
            'SELECT student_id FROM students WHERE student_id = $1',
            [student_id]
          );
          if (studentExists.rows.length === 0) {
            errors.push({ row: rowNum, id: student_id, reason: 'Không tìm thấy sinh viên' });
            continue;
          }
          const alreadyEnrolled = await client.query(
            'SELECT enrollment_id FROM class_enrollments WHERE class_code = $1 AND student_id = $2',
            [class_code, student_id]
          );
          if (alreadyEnrolled.rows.length > 0) {
            errors.push({ row: rowNum, id: student_id, reason: 'Đã được ghi danh' });
            continue;
          }
          await client.query(
            `INSERT INTO class_enrollments (class_code, student_id, enrolled_at)
             VALUES ($1, $2, NOW())`,
            [class_code, student_id]
          );
          created.push({ id: student_id, username: student_id });
        } catch (err) {
          errors.push({ row: rowNum, id: student_id || null, reason: err.message });
        }
      }
    });

    res.status(201).json({
      message: `Ghi danh thành công ${created.length}/${students.length} sinh viên`,
      created_count: created.length,
      created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createEnrollment,
  createBulkEnrollments,
  importClassStudents,
  getClassStudents,
  deleteEnrollment,
  getStudentEnrollments,
};
