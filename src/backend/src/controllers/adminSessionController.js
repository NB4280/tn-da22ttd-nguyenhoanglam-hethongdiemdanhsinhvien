// Module Admin Session: admin lên lịch buổi điểm danh (thời khóa biểu).
// GV KHÔNG tạo buổi; chỉ tới giờ vào mở/đóng phiên (xem attendanceSessionController).
const { query, withTransaction } = require('../config/db');

// Validate & chuẩn hóa 1 dòng buổi học. Trả { ok, value } hoặc { ok:false, reason }.
function parseSessionRow({ class_code, session_date, start_time, late_threshold, periods }) {
  class_code = String(class_code ?? '').trim();
  session_date = String(session_date ?? '').trim();
  start_time = String(start_time ?? '').trim();

  if (!class_code || !session_date || !start_time) {
    return { ok: false, reason: 'Thiếu class_code, session_date hoặc start_time' };
  }
  // Ngày/giờ hợp lệ (Postgres sẽ parse; ta kiểm tra nhanh để báo lỗi rõ)
  if (Number.isNaN(Date.parse(session_date))) {
    return { ok: false, reason: 'session_date không hợp lệ (định dạng YYYY-MM-DD)' };
  }
  if (Number.isNaN(Date.parse(start_time))) {
    return { ok: false, reason: 'start_time không hợp lệ (vd 2025-09-01T08:00)' };
  }
  let lt = Number(late_threshold);
  if (!Number.isFinite(lt) || lt < 0) lt = 15;
  let pr = Number(periods);
  if (!Number.isFinite(pr) || pr < 1) pr = 3; // số tiết của buổi, mặc định 3

  return { ok: true, value: { class_code, session_date, start_time, late_threshold: Math.round(lt), periods: Math.round(pr) } };
}

// POST /api/admin/sessions
// Body: { class_code, session_date, start_time, late_threshold=15 }
async function createSession(req, res, next) {
  try {
    const parsed = parseSessionRow(req.body || {});
    if (!parsed.ok) return res.status(400).json({ message: parsed.reason });
    const { class_code, session_date, start_time, late_threshold, periods } = parsed.value;

    const cls = await query('SELECT class_code FROM classes WHERE class_code = $1', [class_code]);
    if (cls.rows.length === 0) {
      return res.status(400).json({ message: 'Lớp học phần (class_code) không tồn tại' });
    }

    const result = await query(
      `INSERT INTO attendance_sessions (class_code, session_date, start_time, late_threshold, periods, is_active)
       VALUES ($1, $2, $3, $4, $5, false)
       RETURNING *`,
      [class_code, session_date, start_time, late_threshold, periods]
    );
    res.status(201).json({ message: 'Tạo buổi học thành công', session: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/sessions/bulk
// Body: { sessions: [{ class_code, session_date, start_time, late_threshold }, ...] }
// Trả shape mà BulkAccountImport (FE) mong đợi.
async function bulkSessions(req, res, next) {
  try {
    const { sessions } = req.body;
    if (!Array.isArray(sessions) || sessions.length === 0) {
      return res.status(400).json({ message: 'sessions phải là mảng và không được rỗng' });
    }

    // Lấy trước danh sách lớp hợp lệ để kiểm tra nhanh
    const clsRows = await query('SELECT class_code FROM classes');
    const classSet = new Set(clsRows.rows.map((r) => r.class_code));

    const created = [];
    const errors = [];

    await withTransaction(async (client) => {
      for (let i = 0; i < sessions.length; i++) {
        const rowNum = i + 1;
        const parsed = parseSessionRow(sessions[i] || {});
        if (!parsed.ok) {
          errors.push({ row: rowNum, id: sessions[i]?.class_code || null, reason: parsed.reason });
          continue;
        }
        const { class_code, session_date, start_time, late_threshold, periods } = parsed.value;
        if (!classSet.has(class_code)) {
          errors.push({ row: rowNum, id: class_code, reason: 'Lớp học phần không tồn tại' });
          continue;
        }
        try {
          const r = await client.query(
            `INSERT INTO attendance_sessions (class_code, session_date, start_time, late_threshold, periods, is_active)
             VALUES ($1, $2, $3, $4, $5, false)
             RETURNING session_id`,
            [class_code, session_date, start_time, late_threshold, periods]
          );
          created.push({ id: String(r.rows[0].session_id), username: class_code });
        } catch (err) {
          errors.push({ row: rowNum, id: class_code, reason: err.message });
        }
      }
    });

    res.status(201).json({
      message: `Tạo thành công ${created.length}/${sessions.length} buổi học`,
      created_count: created.length,
      created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/sessions?class_code=...
// Danh sách lịch buổi học (kèm môn, GV, phòng, số đã điểm danh).
async function listSessions(req, res, next) {
  try {
    const { class_code } = req.query;
    const params = [];
    let where = '';
    if (class_code) { params.push(class_code); where = 'WHERE s.class_code = $1'; }

    const result = await query(
      `SELECT
         s.session_id, s.class_code, s.session_date, s.start_time, s.late_threshold, s.periods, s.is_active,
         co.course_name, cl.room, cl.semester,
         l.full_name AS lecturer_name,
         COUNT(ar.record_id)::int AS checked_in_count
       FROM attendance_sessions s
       JOIN classes cl ON s.class_code = cl.class_code
       JOIN courses co ON cl.course_code = co.course_code
       JOIN lecturers l ON cl.lecturer_id = l.lecturer_id
       LEFT JOIN attendance_records ar ON ar.session_id = s.session_id
       ${where}
       GROUP BY s.session_id, co.course_name, cl.room, cl.semester, l.full_name
       ORDER BY s.session_date DESC, s.start_time DESC`,
      params
    );
    res.json({ sessions: result.rows });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/admin/sessions/:id
// Chỉ xóa khi buổi chưa active và chưa có bản ghi điểm danh (giữ lịch sử).
async function deleteSession(req, res, next) {
  try {
    const { id } = req.params;

    const sess = await query('SELECT session_id, is_active FROM attendance_sessions WHERE session_id = $1', [id]);
    if (sess.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy buổi học' });
    }
    if (sess.rows[0].is_active) {
      return res.status(409).json({ message: 'Buổi đang mở — hãy đóng trước khi xóa' });
    }
    const rec = await query('SELECT 1 FROM attendance_records WHERE session_id = $1 LIMIT 1', [id]);
    if (rec.rows.length > 0) {
      return res.status(409).json({ message: 'Buổi đã có dữ liệu điểm danh — không thể xóa' });
    }

    await query('DELETE FROM attendance_sessions WHERE session_id = $1', [id]);
    res.json({ message: 'Đã xóa buổi học', session_id: Number(id) });
  } catch (err) {
    next(err);
  }
}

module.exports = { createSession, bulkSessions, listSessions, deleteSession };
