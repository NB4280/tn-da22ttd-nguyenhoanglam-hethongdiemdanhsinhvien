// Module Admin Session: admin lên lịch buổi điểm danh (thời khóa biểu).
// GV KHÔNG tạo buổi; chỉ tới giờ vào mở/đóng phiên (xem attendanceSessionController).
const { query, withTransaction } = require('../config/db');
const { SHIFTS, SHIFT_PERIODS_PER_PHASE } = require('../utils/constants');
const { logFromReq } = require('../services/activityLog');

// Chuẩn hóa giá trị "buổi" người dùng nhập → khóa shift ('morning'|'afternoon').
// Chấp nhận cả tiếng Việt (Sáng/Chiều) để import Excel dễ.
function normalizeShift(shift) {
  const v = String(shift ?? '').trim().toLowerCase();
  if (['morning', 'sang', 'sáng', 's'].includes(v)) return 'morning';
  if (['afternoon', 'chieu', 'chiều', 'c'].includes(v)) return 'afternoon';
  return null;
}

// Từ 1 dòng nhập (theo BUỔI hoặc theo giờ thủ công) → danh sách dòng buổi để INSERT.
// - Có `shift` → tạo 2 phiên (đầu + cuối) giờ định sẵn, mỗi phiên SHIFT_PERIODS_PER_PHASE tiết.
// - Không có `shift` (nhập thủ công cũ) → 1 dòng theo start_time/periods.
// Trả { ok, rows } hoặc { ok:false, reason }.
function buildSessionRows({ class_code, session_date, shift, start_time, late_threshold, periods }) {
  class_code = String(class_code ?? '').trim();
  session_date = String(session_date ?? '').trim();

  if (!class_code || !session_date) {
    return { ok: false, reason: 'Thiếu class_code hoặc session_date' };
  }
  if (Number.isNaN(Date.parse(session_date))) {
    return { ok: false, reason: 'session_date không hợp lệ (định dạng YYYY-MM-DD)' };
  }
  let lt = Number(late_threshold);
  if (!Number.isFinite(lt) || lt < 0) lt = 15;
  lt = Math.round(lt);

  // ── Theo buổi Sáng/Chiều: tự tạo 2 phiên ──
  if (shift != null && String(shift).trim() !== '') {
    const key = normalizeShift(shift);
    if (!key) return { ok: false, reason: 'Buổi không hợp lệ (chọn Sáng hoặc Chiều)' };
    const s = SHIFTS[key];
    const rows = [
      { class_code, session_date, start_time: `${session_date}T${s.start}`, late_threshold: lt, periods: SHIFT_PERIODS_PER_PHASE, label: `${s.label} · Đầu buổi` },
      { class_code, session_date, start_time: `${session_date}T${s.end}`,   late_threshold: lt, periods: SHIFT_PERIODS_PER_PHASE, label: `${s.label} · Cuối buổi` },
    ];
    return { ok: true, rows };
  }

  // ── Thủ công (giữ tương thích): 1 dòng theo start_time/periods ──
  start_time = String(start_time ?? '').trim();
  if (!start_time) return { ok: false, reason: 'Cần chọn buổi (Sáng/Chiều) hoặc nhập giờ bắt đầu' };
  if (Number.isNaN(Date.parse(start_time))) {
    return { ok: false, reason: 'start_time không hợp lệ (vd 2025-09-01T08:00)' };
  }
  let pr = Number(periods);
  if (!Number.isFinite(pr) || pr < 1) pr = 3;
  return { ok: true, rows: [{ class_code, session_date, start_time, late_threshold: lt, periods: Math.round(pr), label: null }] };
}

// POST /api/admin/sessions
// Body: { class_code, session_date, shift }  (shift = 'morning' | 'afternoon')
//   → tự tạo 2 phiên (đầu + cuối). Vẫn nhận start_time/periods thủ công nếu không có shift.
async function createSession(req, res, next) {
  try {
    const built = buildSessionRows(req.body || {});
    if (!built.ok) return res.status(400).json({ message: built.reason });

    const cls = await query('SELECT class_code FROM classes WHERE class_code = $1', [built.rows[0].class_code]);
    if (cls.rows.length === 0) {
      return res.status(400).json({ message: 'Lớp học phần (class_code) không tồn tại' });
    }

    const sessions = await withTransaction(async (client) => {
      const out = [];
      for (const r of built.rows) {
        const res1 = await client.query(
          `INSERT INTO attendance_sessions (class_code, session_date, start_time, late_threshold, periods, label, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, false)
           RETURNING *`,
          [r.class_code, r.session_date, r.start_time, r.late_threshold, r.periods, r.label]
        );
        out.push(res1.rows[0]);
      }
      return out;
    });

    logFromReq(req, { action: 'create_session', entityType: 'session', entityId: sessions[0]?.class_code, detail: `Tạo buổi học ${sessions[0]?.class_code} (${sessions.length} phiên)` });
    res.status(201).json({
      message: sessions.length > 1
        ? `Đã tạo buổi học (${sessions.length} phiên: đầu buổi + cuối buổi)`
        : 'Tạo buổi học thành công',
      sessions,
    });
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
        const built = buildSessionRows(sessions[i] || {});
        if (!built.ok) {
          errors.push({ row: rowNum, id: sessions[i]?.class_code || null, reason: built.reason });
          continue;
        }
        if (!classSet.has(built.rows[0].class_code)) {
          errors.push({ row: rowNum, id: built.rows[0].class_code, reason: 'Lớp học phần không tồn tại' });
          continue;
        }
        try {
          // 1 dòng nhập có thể ra 2 phiên (Sáng/Chiều) → chèn tất cả.
          for (const r of built.rows) {
            const res1 = await client.query(
              `INSERT INTO attendance_sessions (class_code, session_date, start_time, late_threshold, periods, label, is_active)
               VALUES ($1, $2, $3, $4, $5, $6, false)
               RETURNING session_id`,
              [r.class_code, r.session_date, r.start_time, r.late_threshold, r.periods, r.label]
            );
            created.push({ id: String(res1.rows[0].session_id), username: r.label ? `${r.class_code} · ${r.label}` : r.class_code });
          }
        } catch (err) {
          errors.push({ row: rowNum, id: built.rows[0].class_code, reason: err.message });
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
         s.session_id, s.class_code, s.session_date, s.start_time, s.late_threshold, s.periods, s.label, s.is_active,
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
    logFromReq(req, { action: 'delete_session', entityType: 'session', entityId: id, detail: `Xóa buổi học #${id}` });
    res.json({ message: 'Đã xóa buổi học', session_id: Number(id) });
  } catch (err) {
    next(err);
  }
}

module.exports = { createSession, bulkSessions, listSessions, deleteSession };
