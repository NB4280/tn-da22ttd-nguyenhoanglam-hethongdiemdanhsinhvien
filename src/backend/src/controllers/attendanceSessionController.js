// Module quản lý buổi điểm danh — dành cho giảng viên
// GV tạo buổi → mở → SV điểm danh → đóng
const { query, withTransaction } = require('../config/db');
const { loadSession, unloadSession } = require('../services/aiService');
const { REGISTRATION_STATUS, ATTENDANCE_STATUS } = require('../utils/constants');

// ─── Helper: kiểm tra buổi học có thuộc GV không ─────────────────────────────
async function getSessionIfOwned(sessionId, lecturerId) {
  const result = await query(
    `SELECT s.*, c.lecturer_id
     FROM attendance_sessions s
     JOIN classes c ON s.class_code = c.class_code
     WHERE s.session_id = $1 AND c.lecturer_id = $2`,
    [sessionId, lecturerId]
  );
  return result.rows[0] || null;
}

// GET /api/lecturer/sessions
// Danh sách buổi học của GV, lọc theo class_code nếu cần
async function getMySessions(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { class_code } = req.query;

    let sql = `
      SELECT
        s.session_id,
        s.class_code,
        s.session_date,
        s.start_time,
        s.late_threshold,
        s.is_active,
        co.course_name,
        c.room,
        c.semester,
        COUNT(ar.record_id) AS checked_in_count
      FROM attendance_sessions s
      JOIN classes c ON s.class_code = c.class_code
      JOIN courses co ON c.course_code = co.course_code
      LEFT JOIN attendance_records ar ON s.session_id = ar.session_id
      WHERE c.lecturer_id = $1`;
    const params = [lecturerId];

    if (class_code) {
      params.push(class_code);
      sql += ` AND s.class_code = $${params.length}`;
    }

    sql += ' GROUP BY s.session_id, co.course_name, c.room, c.semester ORDER BY s.session_date DESC, s.start_time DESC';

    const result = await query(sql, params);
    res.json({ count: result.rows.length, sessions: result.rows });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/sessions/:id/open
// Mở buổi điểm danh: is_active = true + load danh sách SV vào AI Service
async function openSession(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: sessionId } = req.params;

    // Kiểm tra buổi học thuộc GV
    const session = await getSessionIfOwned(sessionId, lecturerId);
    if (!session) {
      return res.status(404).json({ message: 'Không tìm thấy buổi học hoặc bạn không có quyền truy cập' });
    }

    if (session.is_active) {
      return res.status(409).json({ message: 'Buổi học đã đang mở' });
    }

    // Lấy SV đã ghi danh + đã duyệt, kèm TẤT CẢ embedding đa góc của mỗi SV.
    // JOIN face_embeddings (không LEFT JOIN) → tự loại SV chưa có embedding nào.
    const studentsResult = await query(
      `SELECT
         s.student_id,
         s.full_name,
         json_agg(fe.embedding) AS embeddings
       FROM class_enrollments ce
       JOIN students s ON ce.student_id = s.student_id
       JOIN face_embeddings fe ON fe.student_id = s.student_id
       WHERE ce.class_code = $1
         AND s.registration_status = $2
       GROUP BY s.student_id, s.full_name`,
      [session.class_code, REGISTRATION_STATUS.APPROVED]
    );

    const students = studentsResult.rows.map((s) => ({
      student_id: s.student_id,
      full_name: s.full_name,
      embeddings: s.embeddings, // mảng-các-mảng (JSONB), node-pg đã parse sẵn
    }));

    // Gọi AI Service để load danh sách vào cache
    try {
      await loadSession(Number(sessionId), students);
    } catch (aiErr) {
      return res.status(aiErr.statusCode || 502).json({
        message: `Không thể kết nối AI Service: ${aiErr.message}`,
      });
    }

    // Đặt buổi học là active
    const updated = await query(
      `UPDATE attendance_sessions SET is_active = true
       WHERE session_id = $1
       RETURNING *`,
      [sessionId]
    );

    res.json({
      message: `Đã mở buổi điểm danh (${students.length} sinh viên có thể điểm danh)`,
      session: updated.rows[0],
      eligible_students: students.length,
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/sessions/:id/close
// Đóng buổi điểm danh: is_active = false + xóa cache AI Service
async function closeSession(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: sessionId } = req.params;

    const session = await getSessionIfOwned(sessionId, lecturerId);
    if (!session) {
      return res.status(404).json({ message: 'Không tìm thấy buổi học hoặc bạn không có quyền truy cập' });
    }

    if (!session.is_active) {
      return res.status(409).json({ message: 'Buổi học đã được đóng' });
    }

    // Xóa cache khỏi AI Service (không bắt lỗi — AI Service có thể đã tự cleanup)
    try {
      await unloadSession(Number(sessionId));
    } catch {
      // Không critical, tiếp tục đóng buổi
    }

    // Đặt is_active = false
    const updated = await query(
      `UPDATE attendance_sessions SET is_active = false
       WHERE session_id = $1
       RETURNING *`,
      [sessionId]
    );

    // Thống kê nhanh
    const stats = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'present') AS present_count,
         COUNT(*) FILTER (WHERE status = 'late')    AS late_count,
         COUNT(*) FILTER (WHERE status = 'absent')  AS absent_count,
         COUNT(*) AS total_checked
       FROM attendance_records
       WHERE session_id = $1`,
      [sessionId]
    );

    res.json({
      message: 'Đã đóng buổi điểm danh',
      session: updated.rows[0],
      summary: stats.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/sessions/:id
// Chi tiết 1 buổi học
async function getSessionDetail(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: sessionId } = req.params;

    const session = await getSessionIfOwned(sessionId, lecturerId);
    if (!session) {
      return res.status(404).json({ message: 'Không tìm thấy buổi học hoặc bạn không có quyền truy cập' });
    }

    // Tổng sinh viên trong lớp
    const totalResult = await query(
      `SELECT COUNT(*) AS total
       FROM class_enrollments
       WHERE class_code = $1`,
      [session.class_code]
    );

    // Thống kê điểm danh
    const statsResult = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'present') AS present_count,
         COUNT(*) FILTER (WHERE status = 'late')    AS late_count,
         COUNT(*) FILTER (WHERE status = 'absent')  AS absent_count
       FROM attendance_records
       WHERE session_id = $1`,
      [sessionId]
    );

    res.json({
      session,
      total_students: Number(totalResult.rows[0].total),
      stats: statsResult.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMySessions,
  openSession,
  closeSession,
  getSessionDetail,
};
