// Cấu hình động cho admin: khung giờ mở điểm danh.
const { getAttendanceWindowConfig, setAttendanceWindowConfig } = require('../services/settingsService');
const { logFromReq } = require('../services/activityLog');

// GET /api/admin/settings/attendance-window
async function getAttendanceWindow(req, res, next) {
  try {
    const cfg = await getAttendanceWindowConfig();
    res.json(cfg);
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/settings/attendance-window
// Body: { enabled?, open_early_minutes?, open_window_minutes? }
async function updateAttendanceWindow(req, res, next) {
  try {
    const { enabled, open_early_minutes, open_window_minutes } = req.body;

    if (enabled != null && typeof enabled !== 'boolean') {
      return res.status(400).json({ message: 'enabled phải là true/false' });
    }
    const early = open_early_minutes;
    const windowMin = open_window_minutes;
    if (early != null && (!Number.isFinite(Number(early)) || Number(early) < 0 || Number(early) > 240)) {
      return res.status(400).json({ message: 'Số phút mở sớm phải trong khoảng 0–240' });
    }
    if (windowMin != null && (!Number.isFinite(Number(windowMin)) || Number(windowMin) < 5 || Number(windowMin) > 1440)) {
      return res.status(400).json({ message: 'Độ dài khung mở phải trong khoảng 5–1440 phút' });
    }

    const cfg = await setAttendanceWindowConfig({
      enabled,
      openEarlyMinutes: early != null ? Number(early) : undefined,
      openWindowMinutes: windowMin != null ? Number(windowMin) : undefined,
    });

    logFromReq(req, {
      action: 'update_settings',
      entityType: 'settings',
      entityId: 'attendance_window',
      detail: cfg.enabled
        ? `Cập nhật khung giờ mở điểm danh: sớm ${cfg.openEarlyMinutes}', khung ${cfg.openWindowMinutes}'`
        : 'Tắt giới hạn khung giờ mở điểm danh (mở lúc nào cũng được)',
    });

    res.json({ message: 'Đã cập nhật khung giờ mở điểm danh', ...cfg });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAttendanceWindow, updateAttendanceWindow };
