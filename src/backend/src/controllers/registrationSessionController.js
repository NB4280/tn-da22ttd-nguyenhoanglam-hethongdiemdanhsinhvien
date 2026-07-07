// Module Admin: quản lý đợt đăng ký khuôn mặt
// Admin mở/đóng đợt, xem danh sách, đặt thời hạn
const { query } = require('../config/db');
const { logFromReq } = require('../services/activityLog');

// POST /api/admin/registration-sessions
// Body: { title, start_date, end_date }
// Tạo đợt đăng ký khuôn mặt mới. Một lúc chỉ nên có 1 đợt active.
async function createRegistrationSession(req, res, next) {
  try {
    const { title, start_date, end_date } = req.body;
    if (!title || !start_date || !end_date) {
      return res.status(400).json({
        message: 'Thiếu thông tin: title, start_date, end_date là bắt buộc',
      });
    }

    const start = new Date(start_date);
    const end = new Date(end_date);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: 'start_date hoặc end_date không hợp lệ' });
    }
    if (end <= start) {
      return res.status(400).json({ message: 'end_date phải sau start_date' });
    }

    const result = await query(
      `INSERT INTO registration_sessions (title, start_date, end_date, is_active)
       VALUES ($1, $2, $3, false)
       RETURNING *`,
      [title, start, end]
    );

    logFromReq(req, { action: 'create_registration_session', entityType: 'registration_session', entityId: result.rows[0].reg_session_id, detail: `Tạo đợt đăng ký "${title}"` });
    res.status(201).json({
      message: 'Tạo đợt đăng ký thành công',
      session: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/registration-sessions
// Danh sách tất cả đợt đăng ký, sắp xếp mới nhất trước
async function listRegistrationSessions(req, res, next) {
  try {
    const result = await query(
      `SELECT 
         reg_session_id,
         title,
         start_date,
         end_date,
         is_active,
         CASE 
           WHEN is_active = true AND NOW() BETWEEN start_date AND end_date THEN 'open'
           WHEN is_active = false THEN 'closed'
           WHEN NOW() < start_date THEN 'upcoming'
           ELSE 'expired'
         END AS computed_status
       FROM registration_sessions
       ORDER BY start_date DESC`
    );

    res.json({
      count: result.rows.length,
      sessions: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/registration-sessions/:id/toggle
// Body: { is_active: true | false }
// Mở hoặc đóng 1 đợt đăng ký
async function toggleRegistrationSession(req, res, next) {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      return res.status(400).json({ message: 'is_active phải là true hoặc false' });
    }

    // Nếu mở đợt mới, đóng tất cả đợt đang mở trước
    if (is_active) {
      await query(
        `UPDATE registration_sessions SET is_active = false 
         WHERE is_active = true AND reg_session_id != $1`,
        [id]
      );
    }

    const result = await query(
      `UPDATE registration_sessions SET is_active = $1
       WHERE reg_session_id = $2
       RETURNING *`,
      [is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy đợt đăng ký' });
    }

    logFromReq(req, { action: 'toggle_registration_session', entityType: 'registration_session', entityId: id, detail: `${is_active ? 'Mở' : 'Đóng'} đợt đăng ký "${result.rows[0].title}"` });
    res.json({
      message: is_active ? 'Đã mở đợt đăng ký' : 'Đã đóng đợt đăng ký',
      session: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createRegistrationSession,
  listRegistrationSessions,
  toggleRegistrationSession,
};
