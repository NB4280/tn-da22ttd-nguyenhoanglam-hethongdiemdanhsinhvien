// Các hằng số dùng chung toàn hệ thống

// Vai trò người dùng
const ROLES = {
  ADMIN: 'admin',       // Quản trị hệ thống (Super Admin) — quyền cao nhất
  MANAGER: 'manager',   // Quản trị viên — quản lý GV/SV/lớp, KHÔNG quản lý tài khoản cấp quản trị
  LECTURER: 'lecturer',
  STUDENT: 'student',
};

// Trạng thái tài khoản (users.status)
const USER_STATUS = {
  ACTIVE: 'active',
  LOCKED: 'locked',
};

// Trạng thái đăng ký khuôn mặt của sinh viên (students.registration_status)
const REGISTRATION_STATUS = {
  NOT_REGISTERED: 'not_registered', // chưa quét khuôn mặt
  PENDING: 'pending',               // đã quét, chờ giảng viên duyệt
  APPROVED: 'approved',             // đã được duyệt
  REJECTED: 'rejected',             // bị từ chối
};

// Trạng thái điểm danh (attendance_records.status)
const ATTENDANCE_STATUS = {
  PRESENT: 'present', // có mặt, đúng giờ
  LATE: 'late',       // đi muộn
  ABSENT: 'absent',   // vắng
};

// Các góc mặt khi đăng ký đa góc (face_embeddings.angle).
// Thứ tự cũng là thứ tự hướng dẫn SV chụp trên giao diện.
const FACE_ANGLES = ['front', 'left', 'right', 'up', 'down'];

// "Học thích nghi": khi điểm danh khớp rất chắc chắn thì lưu thêm embedding của
// khung hình đó (angle='auto') để gallery cập nhật theo ngoại hình thay đổi.
const ADAPTIVE = {
  ENABLED: (process.env.ADAPTIVE_ENABLED || 'true').toLowerCase() === 'true',
  MIN_SIMILARITY: Number(process.env.ADAPTIVE_MIN_SIMILARITY || 0.6), // ngưỡng tin cậy cao
  MAX_PER_STUDENT: Number(process.env.ADAPTIVE_MAX_PER_STUDENT || 15), // giới hạn ảnh auto/SV
  ANGLE: 'auto', // nhãn phân biệt embedding tự học với 5 góc đăng ký
};

// Cấm thi theo tín chỉ: tổng tiết học phần = tín chỉ × PERIODS_PER_CREDIT (chuẩn 15 tiết/TC).
// Cấm khi SỐ TIẾT VẮNG > (ngưỡng% × tổng tiết). Số tiết mỗi buổi lưu ở attendance_sessions.periods.
const EXAM_BAN = {
  PERIODS_PER_CREDIT: Number(process.env.EXAM_PERIODS_PER_CREDIT || 15),
  DEFAULT_THRESHOLD_PERCENT: Number(process.env.EXAM_BAN_THRESHOLD || 20),
};

// Khung giờ được phép MỞ 1 phiên điểm danh (GV chỉ mở được trong khung này; giờ khác chặn).
// Mỗi phiên là 1 lần điểm danh điểm-thời-gian (đầu buổi / cuối buổi), nên khung giờ mở
// là khoảng CỐ ĐỊNH quanh start_time, ĐỘC LẬP với số tiết (số tiết chỉ dùng tính cấm thi).
// GV mở được từ (start − OPEN_EARLY) tới (start + OPEN_WINDOW).
const SESSION_TIMING = {
  OPEN_EARLY_MINUTES: Number(process.env.SESSION_OPEN_EARLY_MINUTES || 15),  // mở sớm trước giờ bắt đầu
  OPEN_WINDOW_MINUTES: Number(process.env.SESSION_OPEN_WINDOW_MINUTES || 60), // độ dài khung mở tính từ giờ bắt đầu
};

// Buổi học: admin chỉ chọn Sáng/Chiều, hệ thống tự tạo 2 phiên (đầu + cuối) với
// giờ định sẵn. Mỗi phiên SHIFT_PERIODS_PER_PHASE tiết → buổi = 2 phiên × số tiết.
// Giờ có thể chỉnh qua .env (HH:MM 24h).
const SHIFTS = {
  morning:   { key: 'morning',   label: 'Sáng',  start: process.env.SHIFT_MORNING_START   || '07:00', end: process.env.SHIFT_MORNING_END   || '10:00' },
  afternoon: { key: 'afternoon', label: 'Chiều', start: process.env.SHIFT_AFTERNOON_START || '13:00', end: process.env.SHIFT_AFTERNOON_END || '16:00' },
};
const SHIFT_PERIODS_PER_PHASE = Number(process.env.SHIFT_PERIODS_PER_PHASE || 2);

module.exports = { ROLES, USER_STATUS, REGISTRATION_STATUS, ATTENDANCE_STATUS, FACE_ANGLES, ADAPTIVE, EXAM_BAN, SESSION_TIMING, SHIFTS, SHIFT_PERIODS_PER_PHASE };
