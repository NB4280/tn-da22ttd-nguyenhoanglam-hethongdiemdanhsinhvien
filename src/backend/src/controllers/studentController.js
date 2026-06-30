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

module.exports = { getMyAttendance };
