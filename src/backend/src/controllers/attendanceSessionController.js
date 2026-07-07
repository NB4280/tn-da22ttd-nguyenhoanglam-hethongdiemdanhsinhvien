// Module quản lý buổi điểm danh — dành cho giảng viên
// GV tạo buổi → mở → SV điểm danh → đóng
const { query, withTransaction } = require('../config/db');
const { unloadSession } = require('../services/aiService');
const { loadGallery } = require('../services/galleryService');
const { computeOpenWindow, fmtTime, openWindowFields } = require('../utils/sessionWindow');
const { getAttendanceWindowConfig } = require('../services/settingsService');
const { logFromReq } = require('../services/activityLog');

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
        s.periods,
        s.label,
        s.is_active,
        co.course_name,
        c.room,
        c.semester,
        l.full_name AS lecturer_name,
        COUNT(ar.record_id) AS checked_in_count
      FROM attendance_sessions s
      JOIN classes c ON s.class_code = c.class_code
      JOIN courses co ON c.course_code = co.course_code
      JOIN lecturers l ON c.lecturer_id = l.lecturer_id
      LEFT JOIN attendance_records ar ON s.session_id = ar.session_id
      WHERE c.lecturer_id = $1`;
    const params = [lecturerId];

    if (class_code) {
      params.push(class_code);
      sql += ` AND s.class_code = $${params.length}`;
    }

    sql += ' GROUP BY s.session_id, co.course_name, c.room, c.semester, l.full_name ORDER BY s.session_date DESC, s.start_time DESC';

    const result = await query(sql, params);
    // Kèm khung giờ mở + có đang trong giờ không, để FE hiển thị/khóa nút mở.
    const winCfg = await getAttendanceWindowConfig();
    const now = new Date();
    const sessions = result.rows.map((s) => ({ ...s, ...openWindowFields(s, winCfg, now) }));
    res.json({ count: sessions.length, sessions });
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

    // Chỉ cho MỞ buổi trong khung giờ đã lên lịch (nếu admin bật giới hạn).
    const winCfg = await getAttendanceWindowConfig();
    if (winCfg.enabled) {
      const win = computeOpenWindow(session, winCfg);
      const now = new Date();
      if (now < win.openFrom) {
        return res.status(403).json({
          message: `Chưa tới giờ điểm danh. Buổi này chỉ mở được từ ${fmtTime(win.openFrom)}`,
          open_from: win.openFrom.toISOString(),
          open_until: win.openUntil.toISOString(),
        });
      }
      if (now > win.openUntil) {
        return res.status(403).json({
          message: `Đã quá giờ điểm danh. Buổi này chỉ mở được đến ${fmtTime(win.openUntil)}`,
          open_from: win.openFrom.toISOString(),
          open_until: win.openUntil.toISOString(),
        });
      }
    }

    // Nạp gallery (SV đã duyệt + đã ghi danh) vào AI cache.
    let eligibleCount;
    try {
      eligibleCount = await loadGallery(sessionId, session.class_code);
    } catch (err) {
      // Lớp chưa có SV nào được duyệt → 422 với thông báo rõ (không phải lỗi AI/mạng).
      if (err.code === 'NO_APPROVED_STUDENTS') {
        return res.status(422).json({ message: err.message });
      }
      // Lỗi kết nối AI Service thật sự.
      return res.status(err.statusCode || 502).json({
        message: `Không thể kết nối AI Service: ${err.message}`,
      });
    }

    // Đặt buổi học là active + đánh dấu đã từng mở (cho thời khóa biểu SV)
    const updated = await query(
      `UPDATE attendance_sessions SET is_active = true, was_opened = true
       WHERE session_id = $1
       RETURNING *`,
      [sessionId]
    );

    logFromReq(req, { action: 'open_session', entityType: 'session', entityId: sessionId, detail: `Mở phiên điểm danh ${session.class_code} #${sessionId}` });
    res.json({
      message: `Đã mở buổi điểm danh (${eligibleCount} sinh viên có thể điểm danh)`,
      session: updated.rows[0],
      eligible_students: eligibleCount,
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

    logFromReq(req, { action: 'close_session', entityType: 'session', entityId: sessionId, detail: `Đóng phiên điểm danh ${session.class_code} #${sessionId}` });
    res.json({
      message: 'Đã đóng buổi điểm danh',
      session: updated.rows[0],
      summary: stats.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/sessions/:id/reload
// Nạp lại gallery vào AI cache khi buổi ĐANG mở — dùng khi có SV mới được duyệt
// khuôn mặt / ghi danh giữa buổi (gallery nạp lúc mở buổi không tự cập nhật).
async function reloadSession(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: sessionId } = req.params;

    const session = await getSessionIfOwned(sessionId, lecturerId);
    if (!session) {
      return res.status(404).json({ message: 'Không tìm thấy buổi học hoặc bạn không có quyền truy cập' });
    }
    if (!session.is_active) {
      return res.status(409).json({ message: 'Buổi học chưa mở' });
    }

    let eligibleCount;
    try {
      eligibleCount = await loadGallery(sessionId, session.class_code);
    } catch (err) {
      if (err.code === 'NO_APPROVED_STUDENTS') {
        return res.status(422).json({ message: err.message });
      }
      return res.status(err.statusCode || 502).json({
        message: `Không thể kết nối AI Service: ${err.message}`,
      });
    }

    res.json({
      message: `Đã nạp lại danh sách (${eligibleCount} sinh viên có thể điểm danh)`,
      eligible_students: eligibleCount,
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

    const winCfg = await getAttendanceWindowConfig();
    res.json({
      session: { ...session, ...openWindowFields(session, winCfg) },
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
  reloadSession,
  getSessionDetail,
};
