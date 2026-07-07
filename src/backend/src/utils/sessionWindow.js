// Khung giờ được phép MỞ 1 phiên điểm danh — khoảng cố định quanh start_time,
// ĐỘC LẬP số tiết: mở được từ (start − OPEN_EARLY) tới (start + OPEN_WINDOW).
// Số phút & bật/tắt lấy từ cấu hình động (settingsService); nếu không truyền cfg
// thì fallback về mặc định trong .env (SESSION_TIMING).
const { SESSION_TIMING } = require('./constants');

function computeOpenWindow(session, cfg) {
  const early = cfg?.openEarlyMinutes ?? SESSION_TIMING.OPEN_EARLY_MINUTES;
  const windowMin = cfg?.openWindowMinutes ?? SESSION_TIMING.OPEN_WINDOW_MINUTES;
  const start = new Date(session.start_time);
  const openFrom = new Date(start.getTime() - early * 60000);
  const openUntil = new Date(start.getTime() + windowMin * 60000);
  return { start, openFrom, openUntil };
}

// Định dạng giờ:phút ngày/tháng (vi-VN) cho thông báo cho người dùng
function fmtTime(d) {
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' ' + d.toLocaleDateString('vi-VN');
}

// Phần bổ sung đính kèm vào 1 session cho FE. Nếu cfg.enabled === false → không giới
// hạn giờ: can_open_now luôn true, không có mốc giờ.
function openWindowFields(session, cfg, now = new Date()) {
  if (cfg && cfg.enabled === false) {
    return { open_from: null, open_until: null, can_open_now: true, window_enabled: false };
  }
  const w = computeOpenWindow(session, cfg);
  return {
    open_from: w.openFrom.toISOString(),
    open_until: w.openUntil.toISOString(),
    can_open_now: now >= w.openFrom && now <= w.openUntil,
    window_enabled: true,
  };
}

module.exports = { computeOpenWindow, fmtTime, openWindowFields };
