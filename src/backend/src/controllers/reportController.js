// Module Report: thống kê điểm danh cho giảng viên (Phase 8)
// Tất cả truy vấn đều giới hạn trong các lớp thuộc GV đang đăng nhập.
const { query } = require('../config/db');
const { EXAM_BAN } = require('../utils/constants');

// Xây mệnh đề lọc dùng chung cho cả báo cáo JSON lẫn export CSV.
// Trả về { where, params } với $1 luôn là lecturerId.
function buildFilter(lecturerId, { class_code, from, to }) {
  const conditions = ['c.lecturer_id = $1'];
  const params = [lecturerId];

  if (class_code) {
    params.push(class_code);
    conditions.push(`ats.class_code = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`ats.session_date >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    conditions.push(`ats.session_date <= $${params.length}`);
  }

  return { where: conditions.join(' AND '), params };
}

// Thống kê theo từng sinh viên trong phạm vi lọc.
async function queryStudentStats(lecturerId, filters) {
  const { where, params } = buildFilter(lecturerId, filters);

  const result = await query(
    `SELECT
       s.student_id,
       s.full_name,
       s.class_name,
       COUNT(DISTINCT ats.session_id) AS total_sessions,
       COUNT(*) FILTER (WHERE ar.status = 'present') AS present,
       COUNT(*) FILTER (WHERE ar.status = 'late')    AS late,
       COUNT(*) FILTER (WHERE ar.record_id IS NULL AND ats.is_active = false) AS absent
     FROM attendance_sessions ats
     JOIN classes c           ON ats.class_code = c.class_code
     JOIN class_enrollments ce ON ce.class_code = ats.class_code
     JOIN students s          ON ce.student_id = s.student_id
     LEFT JOIN attendance_records ar
       ON ar.session_id = ats.session_id AND ar.student_id = s.student_id
     WHERE ${where}
     GROUP BY s.student_id, s.full_name, s.class_name
     ORDER BY s.full_name`,
    params
  );

  // Ép kiểu số + tính tỷ lệ (Postgres COUNT trả về chuỗi)
  return result.rows.map((r) => {
    const present = Number(r.present);
    const late = Number(r.late);
    const absent = Number(r.absent);
    const counted = present + late + absent;
    return {
      student_id: r.student_id,
      full_name: r.full_name,
      class_name: r.class_name,
      total_sessions: Number(r.total_sessions),
      present,
      late,
      absent,
      attendance_rate: counted > 0 ? Math.round(((present + late) / counted) * 100) : null,
    };
  });
}

// GET /api/lecturer/reports/attendance?class_code=&from=&to=
async function getAttendanceReport(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const filters = {
      class_code: req.query.class_code,
      from: req.query.from,
      to: req.query.to,
    };

    const students = await queryStudentStats(lecturerId, filters);

    // Tổng số buổi học khớp bộ lọc
    const { where, params } = buildFilter(lecturerId, filters);
    const sessionCount = await query(
      `SELECT COUNT(*) AS total
       FROM attendance_sessions ats
       JOIN classes c ON ats.class_code = c.class_code
       WHERE ${where}`,
      params
    );

    const summary = students.reduce(
      (acc, s) => {
        acc.present += s.present;
        acc.late += s.late;
        acc.absent += s.absent;
        return acc;
      },
      { present: 0, late: 0, absent: 0 }
    );
    summary.total_students = students.length;
    summary.total_sessions = Number(sessionCount.rows[0].total);
    const counted = summary.present + summary.late + summary.absent;
    summary.attendance_rate = counted > 0
      ? Math.round(((summary.present + summary.late) / counted) * 100)
      : null;

    res.json({ filters, summary, students });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/reports/attendance/export?class_code=&from=&to=
// Trả file CSV (UTF-8 BOM để Excel hiển thị đúng tiếng Việt).
async function exportAttendanceCsv(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const filters = {
      class_code: req.query.class_code,
      from: req.query.from,
      to: req.query.to,
    };

    const students = await queryStudentStats(lecturerId, filters);

    const header = ['Mã SV', 'Họ tên', 'Lớp', 'Tổng buổi', 'Có mặt', 'Muộn', 'Vắng', 'Tỷ lệ (%)'];
    const escape = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const lines = [header.join(',')];
    for (const s of students) {
      lines.push([
        s.student_id, s.full_name, s.class_name, s.total_sessions,
        s.present, s.late, s.absent, s.attendance_rate ?? '',
      ].map(escape).join(','));
    }

    const csv = '﻿' + lines.join('\r\n');
    const filename = `bao-cao-diem-danh${filters.class_code ? '-' + filters.class_code : ''}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
}

// ─── Danh sách cấm thi tự động (theo % vắng) ─────────────────────────────────

// Ngưỡng % (0-100), mặc định theo cấu hình (20%).
function parseThreshold(q) {
  let t = Number(q);
  if (!Number.isFinite(t)) t = EXAM_BAN.DEFAULT_THRESHOLD_PERCENT;
  return Math.min(100, Math.max(0, t));
}

// Cấm thi THEO TÍN CHỈ (tính bằng TIẾT):
//   tổng tiết học phần = tín chỉ × PERIODS_PER_CREDIT (15)
//   tiết vắng = tổng số tiết của các buổi ĐÃ DIỄN RA mà SV không có mặt/muộn
//   tiết được phép nghỉ = ngưỡng% × tổng tiết
//   CẤM THI khi tiết vắng > tiết được phép nghỉ
// Chỉ tính buổi đã diễn ra (session_date <= hôm nay). lecturerId != null = lớp của GV.
async function queryExamBan({ lecturerId = null, class_code, threshold }) {
  const conditions = ['ats.session_date <= CURRENT_DATE'];
  const params = [];
  if (lecturerId) { params.push(lecturerId); conditions.push(`c.lecturer_id = $${params.length}`); }
  if (class_code) { params.push(class_code); conditions.push(`ats.class_code = $${params.length}`); }
  const where = conditions.join(' AND ');

  const result = await query(
    `SELECT
       ats.class_code,
       co.course_name,
       co.credits,
       l.full_name AS lecturer_name,
       s.student_id,
       s.full_name,
       COUNT(DISTINCT ats.session_id) AS held_sessions,
       COALESCE(SUM(ats.periods) FILTER (
         WHERE ar.status IS NULL OR ar.status NOT IN ('present','late')
       ), 0) AS absent_periods
     FROM attendance_sessions ats
     JOIN classes c            ON ats.class_code = c.class_code
     JOIN courses co           ON c.course_code = co.course_code
     JOIN lecturers l          ON c.lecturer_id = l.lecturer_id
     JOIN class_enrollments ce ON ce.class_code = ats.class_code
     JOIN students s           ON ce.student_id = s.student_id
     LEFT JOIN attendance_records ar
       ON ar.session_id = ats.session_id AND ar.student_id = s.student_id
     WHERE ${where}
     GROUP BY ats.class_code, co.course_name, co.credits, l.full_name, s.student_id, s.full_name`,
    params
  );

  const perCredit = EXAM_BAN.PERIODS_PER_CREDIT;

  return result.rows
    .map((r) => {
      const credits = Number(r.credits);
      const total_periods = credits * perCredit;            // tổng tiết học phần
      const absent_periods = Number(r.absent_periods);      // tiết đã vắng
      const allowed_periods = Math.floor((total_periods * threshold) / 100); // tiết được phép nghỉ
      const absent_rate = total_periods > 0 ? Math.round((absent_periods / total_periods) * 100) : 0;
      return {
        class_code: r.class_code,
        course_name: r.course_name,
        credits,
        lecturer_name: r.lecturer_name,
        student_id: r.student_id,
        full_name: r.full_name,
        held_sessions: Number(r.held_sessions),
        total_periods,
        absent_periods,
        allowed_periods,
        absent_rate,
        banned: absent_periods > allowed_periods,
      };
    })
    // Bị cấm lên đầu, rồi theo tiết vắng giảm dần
    .sort((a, b) =>
      (Number(b.banned) - Number(a.banned)) ||
      (b.absent_periods - a.absent_periods) ||
      a.student_id.localeCompare(b.student_id)
    );
}

function examBanToCsv(rows) {
  const header = ['Mã SV', 'Họ tên', 'Mã lớp', 'Môn học', 'Tín chỉ', 'Giảng viên',
    'Tổng tiết', 'Tiết vắng', 'Được nghỉ tối đa', '% vắng', 'Cấm thi'];
  const escape = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([
      r.student_id, r.full_name, r.class_code, r.course_name, r.credits, r.lecturer_name,
      r.total_periods, r.absent_periods, r.allowed_periods, r.absent_rate, r.banned ? 'CẤM THI' : '',
    ].map(escape).join(','));
  }
  return '﻿' + lines.join('\r\n');
}

// GET /api/lecturer/reports/exam-ban?class_code=&threshold=
async function getExamBan(req, res, next) {
  try {
    const threshold = parseThreshold(req.query.threshold);
    const students = await queryExamBan({ lecturerId: req.user.id, class_code: req.query.class_code, threshold });
    res.json({ threshold, banned_count: students.filter((s) => s.banned).length, students });
  } catch (err) { next(err); }
}

// GET /api/admin/reports/exam-ban?class_code=&threshold=  (toàn trường)
async function getExamBanAdmin(req, res, next) {
  try {
    const threshold = parseThreshold(req.query.threshold);
    const students = await queryExamBan({ lecturerId: null, class_code: req.query.class_code, threshold });
    res.json({ threshold, banned_count: students.filter((s) => s.banned).length, students });
  } catch (err) { next(err); }
}

async function exportExamBanCsv(req, res, next) {
  try {
    const threshold = parseThreshold(req.query.threshold);
    const isAdmin = req.user.role === 'admin';
    const rows = await queryExamBan({
      lecturerId: isAdmin ? null : req.user.id,
      class_code: req.query.class_code,
      threshold,
    });
    const csv = examBanToCsv(rows);
    const filename = `danh-sach-cam-thi${req.query.class_code ? '-' + req.query.class_code : ''}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) { next(err); }
}

module.exports = {
  getAttendanceReport,
  exportAttendanceCsv,
  getExamBan,
  getExamBanAdmin,
  exportExamBanCsv,
};
