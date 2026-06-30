// Module Lecturer: các chức năng dành cho giảng viên
// Phase 5: duyệt/từ chối đăng ký khuôn mặt của sinh viên thuộc mình
const { query, withTransaction } = require('../config/db');
const { REGISTRATION_STATUS } = require('../utils/constants');

// ─── Helper: kiểm tra sinh viên có thuộc GV đang đăng nhập không ─────────────
async function assertStudentBelongsToLecturer(studentId, lecturerId) {
  const result = await query(
    'SELECT student_id FROM students WHERE student_id = $1 AND lecturer_id = $2',
    [studentId, lecturerId]
  );
  return result.rows.length > 0;
}

// GET /api/lecturer/pending-students
// Danh sách SV có registration_status = 'pending' thuộc GV đang đăng nhập
async function getPendingStudents(req, res, next) {
  try {
    const lecturerId = req.user.id;

    const result = await query(
      `SELECT
         s.student_id,
         s.full_name,
         s.class_name,
         s.registration_status,
         s.updated_at,
         u.username,
         u.status AS account_status
       FROM students s
       JOIN users u ON s.student_id = u.id
       WHERE s.lecturer_id = $1
         AND s.registration_status = $2
       ORDER BY s.updated_at ASC`,
      [lecturerId, REGISTRATION_STATUS.PENDING]
    );

    res.json({
      count: result.rows.length,
      students: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/students
// Toàn bộ danh sách SV thuộc GV, có thể lọc theo registration_status
async function getMyStudents(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { registration_status } = req.query;

    const validStatuses = Object.values(REGISTRATION_STATUS);
    if (registration_status && !validStatuses.includes(registration_status)) {
      return res.status(400).json({
        message: `registration_status không hợp lệ. Chỉ chấp nhận: ${validStatuses.join(', ')}`,
      });
    }

    let sql = `
      SELECT
        s.student_id,
        s.full_name,
        s.class_name,
        s.registration_status,
        s.updated_at,
        s.approved_by,
        u.username,
        u.status AS account_status
      FROM students s
      JOIN users u ON s.student_id = u.id
      WHERE s.lecturer_id = $1`;
    const params = [lecturerId];

    if (registration_status) {
      params.push(registration_status);
      sql += ` AND s.registration_status = $${params.length}`;
    }

    sql += ' ORDER BY s.full_name';

    const result = await query(sql, params);

    res.json({
      count: result.rows.length,
      students: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/students/:id/approve
// Duyệt đăng ký khuôn mặt của SV
// Chỉ được thao tác lên SV thuộc mình và đang ở trạng thái pending
async function approveStudent(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: studentId } = req.params;

    // Kiểm tra SV tồn tại và thuộc GV này
    const belongs = await assertStudentBelongsToLecturer(studentId, lecturerId);
    if (!belongs) {
      return res.status(403).json({
        message: 'Sinh viên này không thuộc quyền quản lý của bạn',
      });
    }

    // Kiểm tra trạng thái hiện tại phải là pending
    const studentResult = await query(
      'SELECT registration_status FROM students WHERE student_id = $1',
      [studentId]
    );
    const student = studentResult.rows[0];

    if (student.registration_status !== REGISTRATION_STATUS.PENDING) {
      return res.status(409).json({
        message: `Không thể duyệt: sinh viên đang ở trạng thái "${student.registration_status}"`,
        registration_status: student.registration_status,
      });
    }

    // Duyệt: set approved + ghi approved_by
    const result = await query(
      `UPDATE students
       SET registration_status = $1,
           approved_by = $2,
           updated_at = NOW()
       WHERE student_id = $3
       RETURNING student_id, full_name, registration_status, approved_by, updated_at`,
      [REGISTRATION_STATUS.APPROVED, lecturerId, studentId]
    );

    res.json({
      message: 'Đã duyệt đăng ký khuôn mặt thành công',
      student: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/students/:id/reject
// Từ chối đăng ký khuôn mặt của SV
// Body: { note } (lý do từ chối, tùy chọn)
async function rejectStudent(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: studentId } = req.params;
    const { note } = req.body;

    // Kiểm tra SV thuộc GV này
    const belongs = await assertStudentBelongsToLecturer(studentId, lecturerId);
    if (!belongs) {
      return res.status(403).json({
        message: 'Sinh viên này không thuộc quyền quản lý của bạn',
      });
    }

    // Kiểm tra trạng thái hiện tại phải là pending
    const studentResult = await query(
      'SELECT registration_status FROM students WHERE student_id = $1',
      [studentId]
    );
    const student = studentResult.rows[0];

    if (student.registration_status !== REGISTRATION_STATUS.PENDING) {
      return res.status(409).json({
        message: `Không thể từ chối: sinh viên đang ở trạng thái "${student.registration_status}"`,
        registration_status: student.registration_status,
      });
    }

    // Từ chối: set rejected + XÓA embedding đa góc để SV có thể quét lại.
    // Gói trong transaction để 2 thao tác cùng thành công/thất bại.
    const result = await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM face_embeddings WHERE student_id = $1`,
        [studentId]
      );
      const upd = await client.query(
        `UPDATE students
         SET registration_status = $1,
             approved_by = NULL,
             updated_at = NOW()
         WHERE student_id = $2
         RETURNING student_id, full_name, registration_status, updated_at`,
        [REGISTRATION_STATUS.REJECTED, studentId]
      );
      return upd;
    });

    res.json({
      message: 'Đã từ chối đăng ký khuôn mặt',
      note: note || null,
      student: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/classes
// Danh sách lớp học phần GV đang phụ trách (kèm sĩ số) — dùng cho bộ lọc báo cáo
async function getMyClasses(req, res, next) {
  try {
    const lecturerId = req.user.id;

    const result = await query(
      `SELECT
         c.class_code,
         c.room,
         c.semester,
         co.course_code,
         co.course_name,
         COUNT(ce.student_id) AS enrolled_count
       FROM classes c
       JOIN courses co ON c.course_code = co.course_code
       LEFT JOIN class_enrollments ce ON ce.class_code = c.class_code
       WHERE c.lecturer_id = $1
       GROUP BY c.class_code, c.room, c.semester, co.course_code, co.course_name
       ORDER BY c.class_code`,
      [lecturerId]
    );

    res.json({
      count: result.rows.length,
      classes: result.rows.map((r) => ({ ...r, enrolled_count: Number(r.enrolled_count) })),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPendingStudents,
  getMyStudents,
  approveStudent,
  rejectStudent,
  getMyClasses,
};
