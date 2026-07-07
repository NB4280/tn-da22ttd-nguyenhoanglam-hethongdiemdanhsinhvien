// Cấu hình động (app_settings) — cho admin chỉnh lúc chạy, không cần sửa .env.
// Cache ở memory, làm mới sau mỗi lần ghi. (Đơn tiến trình; nếu chạy nhiều instance
// thì cân nhắc bỏ cache hoặc dùng Redis.)
const { query } = require('../config/db');
const { SESSION_TIMING } = require('../utils/constants');

const KEYS = {
  ENABLED: 'attendance_window_enabled',
  EARLY: 'attendance_open_early_minutes',
  WINDOW: 'attendance_open_window_minutes',
};

let cache = null;

async function loadAttendanceWindow() {
  const res = await query(
    'SELECT key, value FROM app_settings WHERE key = ANY($1)',
    [[KEYS.ENABLED, KEYS.EARLY, KEYS.WINDOW]]
  );
  const m = {};
  for (const r of res.rows) m[r.key] = r.value;
  cache = {
    enabled: m[KEYS.ENABLED] != null ? m[KEYS.ENABLED] === 'true' : true,
    openEarlyMinutes: m[KEYS.EARLY] != null ? Number(m[KEYS.EARLY]) : SESSION_TIMING.OPEN_EARLY_MINUTES,
    openWindowMinutes: m[KEYS.WINDOW] != null ? Number(m[KEYS.WINDOW]) : SESSION_TIMING.OPEN_WINDOW_MINUTES,
  };
  return cache;
}

async function getAttendanceWindowConfig() {
  return cache || loadAttendanceWindow();
}

// Cập nhật (chỉ các trường được truyền). Trả về config mới.
async function setAttendanceWindowConfig({ enabled, openEarlyMinutes, openWindowMinutes }) {
  const rows = [];
  if (enabled != null) rows.push([KEYS.ENABLED, enabled ? 'true' : 'false']);
  if (openEarlyMinutes != null) rows.push([KEYS.EARLY, String(Math.round(openEarlyMinutes))]);
  if (openWindowMinutes != null) rows.push([KEYS.WINDOW, String(Math.round(openWindowMinutes))]);
  for (const [k, v] of rows) {
    await query(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [k, v]
    );
  }
  return loadAttendanceWindow(); // làm mới cache
}

module.exports = { getAttendanceWindowConfig, setAttendanceWindowConfig };
