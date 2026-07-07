// Module Student: các chức năng dành cho sinh viên đang đăng nhập
// Phase 8: xem lịch sử điểm danh của bản thân
const { query } = require('../config/db');

// GET /api/student/attendance
// Lịch sử điểm danh của SV: mọi buổi học thuộc các lớp SV đã ghi danh.
// - Có record → dùng status thật (present/late)
// - Không record + buổi đã đóng → 'absent'
// - Không record + buổi đang mở → 'ongoing' (chưa điểm danh)
async function getMyAttendance(req, res, next) {
  try {
    const studentId = req.user.id;

    const result = await query(
      `SELECT
         ats.session_id,
         ats.class_code,
         co.course_name,
         c.room,
         ats.session_date,
         ats.start_time,
         ats.is_active,
         ar.check_in_time,
         CASE
           WHEN ar.status IS NOT NULL THEN ar.status
           WHEN ats.is_active THEN 'ongoing'
           ELSE 'absent'
         END AS status
       FROM class_enrollments ce
       JOIN classes c   ON ce.class_code = c.class_code
       JOIN courses co  ON c.course_code = co.course_code
       JOIN attendance_sessions ats ON ats.class_code = ce.class_code
       LEFT JOIN attendance_records ar
         ON ar.session_id = ats.session_id AND ar.student_id = ce.student_id
       WHERE ce.student_id = $1
       ORDER BY ats.session_date DESC, ats.start_time DESC`,
      [studentId]
    );

    const records = result.rows;

    // Tổng hợp nhanh cho phần thẻ thống kê
    const summary = records.reduce(
      (acc, r) => {
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      },
      { present: 0, late: 0, absent: 0, ongoing: 0 }
    );
    summary.total = records.length;
    // Tỷ lệ tham dự = (có mặt + muộn) / (các buổi đã chốt), bỏ qua buổi đang diễn ra
    const counted = summary.present + summary.late + summary.absent;
    summary.attendance_rate = counted > 0
      ? Math.round(((summary.present + summary.late) / counted) * 100)
      : null;

    res.json({ summary, records });
  } catch (err) {
    next(err);
  }
}

// GET /api/student/timetable
// Thời khóa biểu SV: mọi phiên điểm danh của các lớp SV đã ghi danh, kèm trạng thái
// điểm danh của chính SV (student_status = null nếu chưa có bản ghi) và cờ was_opened.
// Frontend tự gộp 2 phiên/buổi và tô màu.
async function getMyTimetable(req, res, next) {
  try {
    const studentId = req.user.id;
    const result = await query(
      `SELECT
         ats.session_id,
         ats.class_code,
         co.course_name,
         c.room,
         l.full_name AS lecturer_name,
         ats.session_date,
         ats.start_time,
         ats.periods,
         ats.label,
         ats.is_active,
         ats.was_opened,
         ar.status AS student_status
       FROM class_enrollments ce
       JOIN classes c   ON ce.class_code = c.class_code
       JOIN courses co  ON c.course_code = co.course_code
       JOIN lecturers l ON c.lecturer_id = l.lecturer_id
       JOIN attendance_sessions ats ON ats.class_code = ce.class_code
       LEFT JOIN attendance_records ar
         ON ar.session_id = ats.session_id AND ar.student_id = ce.student_id
       WHERE ce.student_id = $1
       ORDER BY ats.session_date, ats.start_time`,
      [studentId]
    );
    res.json({ sessions: result.rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/student/profile
// Thông tin cá nhân SV: hồ sơ + ảnh đại diện (avatar), cố vấn, và các lớp đã ghi danh.
async function getMyProfile(req, res, next) {
  try {
    const studentId = req.user.id;

    const profileResult = await query(
      `SELECT
         s.student_id,
         s.full_name,
         u.username,
         s.class_name,
         s.avatar_url,
         s.registration_status,
         s.rejection_reason,
         s.updated_at,
         l.full_name  AS advisor_name,
         l.email      AS advisor_email,
         l.department AS advisor_department
       FROM students s
       JOIN users u      ON u.id = s.student_id
       LEFT JOIN lecturers l ON l.lecturer_id = s.lecturer_id
       WHERE s.student_id = $1`,
      [studentId]
    );
    if (profileResult.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy thông tin sinh viên' });
    }

    const classesResult = await query(
      `SELECT c.class_code, co.course_name, co.credits, c.room, c.semester,
              l.full_name AS lecturer_name
       FROM class_enrollments ce
       JOIN classes c  ON ce.class_code = c.class_code
       JOIN courses co ON c.course_code = co.course_code
       JOIN lecturers l ON c.lecturer_id = l.lecturer_id
       WHERE ce.student_id = $1
       ORDER BY co.course_name`,
      [studentId]
    );

    res.json({ profile: profileResult.rows[0], classes: classesResult.rows });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyAttendance, getMyTimetable, getMyProfile };
