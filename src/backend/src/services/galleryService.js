// Gallery service — nạp danh sách SV (đã duyệt + đã ghi danh) kèm embedding đa góc
// vào cache của AI Service cho 1 buổi điểm danh. Dùng chung cho:
//   - openSession   : mở buổi → nạp gallery lần đầu
//   - checkIn        : tự nạp lại (self-heal) khi cache AI mất/hết hạn
//   - reloadGallery  : GV bấm nạp lại khi có SV mới được duyệt giữa buổi
const { query } = require('../config/db');
const { loadSession } = require('./aiService');
const { REGISTRATION_STATUS } = require('../utils/constants');

// Lấy SV của lớp đã DUYỆT khuôn mặt (có embedding), gom embedding đa góc.
// JOIN face_embeddings (không LEFT JOIN) → tự loại SV chưa có embedding nào.
async function fetchApprovedStudents(classCode) {
  const result = await query(
    `SELECT
       s.student_id,
       s.full_name,
       json_agg(fe.embedding) AS embeddings
     FROM class_enrollments ce
     JOIN students s ON ce.student_id = s.student_id
     JOIN face_embeddings fe ON fe.student_id = s.student_id
     WHERE ce.class_code = $1
       AND s.registration_status = $2
     GROUP BY s.student_id, s.full_name`,
    [classCode, REGISTRATION_STATUS.APPROVED]
  );
  return result.rows.map((s) => ({
    student_id: s.student_id,
    full_name: s.full_name,
    embeddings: s.embeddings, // mảng-các-mảng (JSONB), node-pg đã parse sẵn
  }));
}

// Nạp gallery của buổi vào AI cache. Trả về số SV đã nạp.
// Ném lỗi nếu không có SV nào đủ điều kiện (caller tự quyết cách báo).
async function loadGallery(sessionId, classCode) {
  const students = await fetchApprovedStudents(classCode);
  if (students.length === 0) {
    const err = new Error('Lớp chưa có sinh viên nào được duyệt khuôn mặt để điểm danh');
    err.code = 'NO_APPROVED_STUDENTS';
    throw err;
  }
  await loadSession(Number(sessionId), students);
  return students.length;
}

module.exports = { fetchApprovedStudents, loadGallery };
