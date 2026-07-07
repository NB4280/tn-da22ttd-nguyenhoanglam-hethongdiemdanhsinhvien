// Module Lecturer: các chức năng dành cho giảng viên
// Phase 5: duyệt/từ chối đăng ký khuôn mặt của sinh viên thuộc mình
const { query, withTransaction } = require('../config/db');
const { extractEmbeddingNoLiveness } = require('../services/aiService');
const { logFromReq } = require('../services/activityLog');
const { REGISTRATION_STATUS, FACE_ANGLES } = require('../utils/constants');

// Cosine similarity giữa 2 vector (embedding InsightFace đã normalize → ~= dot product).
// Vẫn chia chuẩn để an toàn nếu vector chưa chuẩn hóa tuyệt đối.
function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return null;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return null;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ─── Helper: kiểm tra sinh viên có thuộc GV đang đăng nhập không ─────────────
async function assertStudentBelongsToLecturer(studentId, lecturerId) {
  const result = await query(
    'SELECT student_id FROM students WHERE student_id = $1 AND lecturer_id = $2',
    [studentId, lecturerId]
  );
  return result.rows.length > 0;
}

// GET /api/lecturer/pending-students
// Danh sách SV có registration_status = 'pending' thuộc GV đang đăng nhập
async function getPendingStudents(req, res, next) {
  try {
    const lecturerId = req.user.id;

    const result = await query(
      `SELECT
         s.student_id,
         s.full_name,
         s.class_name,
         s.registration_status,
         s.updated_at,
         u.username,
         u.status AS account_status
       FROM students s
       JOIN users u ON s.student_id = u.id
       WHERE s.lecturer_id = $1
         AND s.registration_status = $2
       ORDER BY s.updated_at ASC`,
      [lecturerId, REGISTRATION_STATUS.PENDING]
    );

    res.json({
      count: result.rows.length,
      students: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/students
// Toàn bộ danh sách SV thuộc GV, có thể lọc theo registration_status
async function getMyStudents(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { registration_status } = req.query;

    const validStatuses = Object.values(REGISTRATION_STATUS);
    if (registration_status && !validStatuses.includes(registration_status)) {
      return res.status(400).json({
        message: `registration_status không hợp lệ. Chỉ chấp nhận: ${validStatuses.join(', ')}`,
      });
    }

    let sql = `
      SELECT
        s.student_id,
        s.full_name,
        s.class_name,
        s.registration_status,
        s.updated_at,
        s.approved_by,
        u.username,
        u.status AS account_status
      FROM students s
      JOIN users u ON s.student_id = u.id
      WHERE s.lecturer_id = $1`;
    const params = [lecturerId];

    if (registration_status) {
      params.push(registration_status);
      sql += ` AND s.registration_status = $${params.length}`;
    }

    sql += ' ORDER BY s.full_name';

    const result = await query(sql, params);

    res.json({
      count: result.rows.length,
      students: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/students/:id/approve
// Duyệt đăng ký khuôn mặt của SV
// Chỉ được thao tác lên SV thuộc mình và đang ở trạng thái pending
async function approveStudent(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: studentId } = req.params;

    // Kiểm tra SV tồn tại và thuộc GV này
    const belongs = await assertStudentBelongsToLecturer(studentId, lecturerId);
    if (!belongs) {
      return res.status(403).json({
        message: 'Sinh viên này không thuộc quyền quản lý của bạn',
      });
    }

    // Kiểm tra trạng thái hiện tại phải là pending
    const studentResult = await query(
      'SELECT registration_status FROM students WHERE student_id = $1',
      [studentId]
    );
    const student = studentResult.rows[0];

    if (student.registration_status !== REGISTRATION_STATUS.PENDING) {
      return res.status(409).json({
        message: `Không thể duyệt: sinh viên đang ở trạng thái "${student.registration_status}"`,
        registration_status: student.registration_status,
      });
    }

    // Duyệt: set approved + ghi approved_by + ghi nhật ký (cùng transaction)
    const result = await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE students
         SET registration_status = $1,
             approved_by = $2,
             rejection_reason = NULL,
             updated_at = NOW()
         WHERE student_id = $3
         RETURNING student_id, full_name, registration_status, approved_by, updated_at`,
        [REGISTRATION_STATUS.APPROVED, lecturerId, studentId]
      );
      await client.query(
        `INSERT INTO face_review_logs (student_id, lecturer_id, action, note)
         VALUES ($1, $2, 'approve', NULL)`,
        [studentId, lecturerId]
      );
      return upd;
    });

    logFromReq(req, { action: 'approve_face', entityType: 'student', entityId: studentId, detail: `Duyệt khuôn mặt SV ${result.rows[0].full_name} (${studentId})` });
    res.json({
      message: 'Đã duyệt đăng ký khuôn mặt thành công',
      student: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/lecturer/students/:id/reject
// Từ chối đăng ký khuôn mặt của SV
// Body: { note } (lý do từ chối, tùy chọn)
async function rejectStudent(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: studentId } = req.params;
    const { note } = req.body;

    // Kiểm tra SV thuộc GV này
    const belongs = await assertStudentBelongsToLecturer(studentId, lecturerId);
    if (!belongs) {
      return res.status(403).json({
        message: 'Sinh viên này không thuộc quyền quản lý của bạn',
      });
    }

    // Kiểm tra trạng thái hiện tại phải là pending
    const studentResult = await query(
      'SELECT registration_status FROM students WHERE student_id = $1',
      [studentId]
    );
    const student = studentResult.rows[0];

    if (student.registration_status !== REGISTRATION_STATUS.PENDING) {
      return res.status(409).json({
        message: `Không thể từ chối: sinh viên đang ở trạng thái "${student.registration_status}"`,
        registration_status: student.registration_status,
      });
    }

    // Từ chối: set rejected + XÓA embedding & ảnh đăng ký để SV có thể quét lại.
    // Gói trong transaction để các thao tác cùng thành công/thất bại.
    const result = await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM face_embeddings WHERE student_id = $1`,
        [studentId]
      );
      await client.query(
        `DELETE FROM face_images WHERE student_id = $1`,
        [studentId]
      );
      const upd = await client.query(
        `UPDATE students
         SET registration_status = $1,
             approved_by = NULL,
             rejection_reason = $2,
             updated_at = NOW()
         WHERE student_id = $3
         RETURNING student_id, full_name, registration_status, rejection_reason, updated_at`,
        [REGISTRATION_STATUS.REJECTED, note?.trim() || null, studentId]
      );
      await client.query(
        `INSERT INTO face_review_logs (student_id, lecturer_id, action, note)
         VALUES ($1, $2, 'reject', $3)`,
        [studentId, lecturerId, note?.trim() || null]
      );
      return upd;
    });

    logFromReq(req, { action: 'reject_face', entityType: 'student', entityId: studentId, detail: `Yêu cầu đăng ký lại SV ${result.rows[0].full_name} (${studentId})${note ? ` — ${note.trim()}` : ''}` });
    res.json({
      message: 'Đã từ chối đăng ký khuôn mặt',
      note: note || null,
      student: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/students/:id/faces
// Ảnh khuôn mặt SV gửi lúc đăng ký + ảnh hồ sơ (để GV xem & đối chiếu khi duyệt).
// Chỉ cho xem SV thuộc GV đang đăng nhập.
async function getStudentFaces(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: studentId } = req.params;

    const belongs = await assertStudentBelongsToLecturer(studentId, lecturerId);
    if (!belongs) {
      return res.status(403).json({ message: 'Sinh viên này không thuộc quyền quản lý của bạn' });
    }

    const studentResult = await query(
      `SELECT student_id, full_name, class_name, registration_status, avatar_url
       FROM students WHERE student_id = $1`,
      [studentId]
    );
    if (studentResult.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên' });
    }
    const { avatar_url, ...student } = studentResult.rows[0];

    // Lấy ảnh đăng ký, sắp theo thứ tự góc chuẩn (front → left → right → up → down)
    const imgResult = await query(
      `SELECT angle, image, bbox FROM face_images WHERE student_id = $1`,
      [studentId]
    );
    const order = new Map(FACE_ANGLES.map((a, i) => [a, i]));
    const images = imgResult.rows.sort(
      (a, b) => (order.get(a.angle) ?? 99) - (order.get(b.angle) ?? 99)
    );

    // Điểm khớp AI (tham khảo): so embedding ảnh hồ sơ với các embedding đăng ký,
    // lấy MAX (góc khớp nhất). null nếu thiếu ảnh hồ sơ / embedding / AI lỗi / không thấy mặt.
    let match_score = null;
    if (avatar_url) {
      try {
        const embResult = await query(
          `SELECT embedding FROM face_embeddings WHERE student_id = $1`,
          [studentId]
        );
        if (embResult.rows.length > 0) {
          // Ảnh hồ sơ là ảnh TĨNH → tắt liveness để vẫn lấy được embedding.
          const ai = await extractEmbeddingNoLiveness(avatar_url);
          if (ai.face_detected && Array.isArray(ai.embedding) && ai.embedding.length > 0) {
            let best = -1;
            for (const row of embResult.rows) {
              // JSONB → pg trả về array; phòng trường hợp là chuỗi JSON.
              const emb = typeof row.embedding === 'string' ? JSON.parse(row.embedding) : row.embedding;
              const cos = cosineSimilarity(ai.embedding, emb);
              if (cos !== null && cos > best) best = cos;
            }
            if (best > -1) match_score = Math.round(Math.max(0, best) * 100);
          }
        }
      } catch (e) {
        // Lỗi AI/parse không được chặn luồng xem ảnh → giữ match_score = null.
        console.error('match_score error:', e.message);
      }
    }

    res.json({ student, avatar_url: avatar_url || null, images, match_score });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/students/:id/review-history
// Nhật ký duyệt/từ chối của 1 SV (mới → cũ) — để GV thấy SV đã bị từ chối mấy lần, vì sao.
// Chỉ cho xem SV thuộc GV đang đăng nhập.
async function getReviewHistory(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: studentId } = req.params;

    const belongs = await assertStudentBelongsToLecturer(studentId, lecturerId);
    if (!belongs) {
      return res.status(403).json({ message: 'Sinh viên này không thuộc quyền quản lý của bạn' });
    }

    const result = await query(
      `SELECT frl.action, frl.note, frl.created_at, l.full_name AS lecturer_name
       FROM face_review_logs frl
       JOIN lecturers l ON frl.lecturer_id = l.lecturer_id
       WHERE frl.student_id = $1
       ORDER BY frl.created_at DESC`,
      [studentId]
    );

    res.json({ count: result.rows.length, logs: result.rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/classes
// Danh sách lớp học phần GV đang phụ trách (kèm sĩ số) — dùng cho bộ lọc báo cáo
async function getMyClasses(req, res, next) {
  try {
    const lecturerId = req.user.id;

    const result = await query(
      `SELECT
         c.class_code,
         c.room,
         c.semester,
         co.course_code,
         co.course_name,
         COUNT(ce.student_id) AS enrolled_count
       FROM classes c
       JOIN courses co ON c.course_code = co.course_code
       LEFT JOIN class_enrollments ce ON ce.class_code = c.class_code
       WHERE c.lecturer_id = $1
       GROUP BY c.class_code, c.room, c.semester, co.course_code, co.course_name
       ORDER BY c.class_code`,
      [lecturerId]
    );

    res.json({
      count: result.rows.length,
      classes: result.rows.map((r) => ({ ...r, enrolled_count: Number(r.enrolled_count) })),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/cohorts
// Danh sách lớp sinh hoạt mà GV làm cố vấn (kèm sĩ số).
async function getMyCohorts(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const result = await query(
      `SELECT co.class_name,
              COUNT(s.student_id)::int AS student_count
       FROM cohorts co
       LEFT JOIN students s ON s.class_name = co.class_name
       WHERE co.advisor_id = $1
       GROUP BY co.class_name
       ORDER BY co.class_name`,
      [lecturerId]
    );
    res.json({ cohorts: result.rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/cohorts/:class_name/students
// Chuyên cần TỔNG HỢP của SV trong lớp sinh hoạt GV cố vấn — gộp qua TẤT CẢ lớp học
// phần SV đó ghi danh. Chỉ tính buổi đã mở & đóng.
async function getCohortAttendance(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { class_name } = req.params;

    // Xác thực GV là cố vấn lớp này
    const own = await query(
      'SELECT class_name FROM cohorts WHERE class_name = $1 AND advisor_id = $2',
      [class_name, lecturerId]
    );
    if (own.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp sinh hoạt hoặc bạn không phải cố vấn' });
    }

    const students = await query(
      `SELECT
         s.student_id,
         s.full_name,
         s.registration_status,
         COUNT(DISTINCT ce.class_code) AS class_count,
         COUNT(*) FILTER (WHERE ats.was_opened AND ats.is_active = false AND ar.status = 'present') AS present,
         COUNT(*) FILTER (WHERE ats.was_opened AND ats.is_active = false AND ar.status = 'late')    AS late,
         COUNT(*) FILTER (WHERE ats.was_opened AND ats.is_active = false AND ar.record_id IS NULL) AS absent
       FROM students s
       LEFT JOIN class_enrollments ce ON ce.student_id = s.student_id
       LEFT JOIN attendance_sessions ats ON ats.class_code = ce.class_code
       LEFT JOIN attendance_records ar
         ON ar.session_id = ats.session_id AND ar.student_id = s.student_id
       WHERE s.class_name = $1
       GROUP BY s.student_id, s.full_name, s.registration_status
       ORDER BY s.full_name`,
      [class_name]
    );

    const rows = students.rows.map((r) => {
      const present = Number(r.present), late = Number(r.late), absent = Number(r.absent);
      const counted = present + late + absent;
      return {
        student_id: r.student_id,
        full_name: r.full_name,
        registration_status: r.registration_status,
        class_count: Number(r.class_count),
        present, late, absent,
        attendance_rate: counted > 0 ? Math.round(((present + late) / counted) * 100) : null,
      };
    });

    res.json({ class_name, students: rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/classes/:code/students
// Chuyên cần của 1 lớp GV phụ trách: mỗi SV kèm có mặt/muộn/vắng + tỷ lệ + trạng thái mặt.
// Chỉ tính buổi GV ĐÃ MỞ và ĐÃ ĐÓNG (buổi chưa mở không tính vắng).
async function getClassAttendance(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { code: classCode } = req.params;

    // Xác thực lớp thuộc GV
    const cls = await query(
      `SELECT c.class_code, c.room, c.semester, co.course_name, co.credits
       FROM classes c JOIN courses co ON c.course_code = co.course_code
       WHERE c.class_code = $1 AND c.lecturer_id = $2`,
      [classCode, lecturerId]
    );
    if (cls.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp hoặc bạn không phụ trách lớp này' });
    }

    // Tổng số buổi đã mở & đóng của lớp (để hiển thị mẫu số)
    const heldRes = await query(
      `SELECT COUNT(*)::int AS held
       FROM attendance_sessions
       WHERE class_code = $1 AND was_opened = true AND is_active = false`,
      [classCode]
    );

    const students = await query(
      `SELECT
         s.student_id,
         s.full_name,
         s.registration_status,
         COUNT(*) FILTER (WHERE ats.was_opened AND ats.is_active = false AND ar.status = 'present') AS present,
         COUNT(*) FILTER (WHERE ats.was_opened AND ats.is_active = false AND ar.status = 'late')    AS late,
         COUNT(*) FILTER (WHERE ats.was_opened AND ats.is_active = false AND ar.record_id IS NULL) AS absent
       FROM class_enrollments ce
       JOIN students s ON ce.student_id = s.student_id
       LEFT JOIN attendance_sessions ats
         ON ats.class_code = ce.class_code
       LEFT JOIN attendance_records ar
         ON ar.session_id = ats.session_id AND ar.student_id = s.student_id
       WHERE ce.class_code = $1
       GROUP BY s.student_id, s.full_name, s.registration_status
       ORDER BY s.full_name`,
      [classCode]
    );

    const rows = students.rows.map((r) => {
      const present = Number(r.present), late = Number(r.late), absent = Number(r.absent);
      const counted = present + late + absent;
      return {
        student_id: r.student_id,
        full_name: r.full_name,
        registration_status: r.registration_status,
        present, late, absent,
        attendance_rate: counted > 0 ? Math.round(((present + late) / counted) * 100) : null,
      };
    });

    res.json({ class: cls.rows[0], held_sessions: heldRes.rows[0].held, students: rows });
  } catch (err) {
    next(err);
  }
}

// GET /api/lecturer/profile
// Thông tin cá nhân GV + lớp học phần đang phụ trách + lớp sinh hoạt làm cố vấn.
async function getMyProfile(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const profile = await query(
      `SELECT l.lecturer_id, l.full_name, l.email, l.department, u.username, u.role
       FROM lecturers l
       JOIN users u ON u.id = l.lecturer_id
       WHERE l.lecturer_id = $1`,
      [lecturerId]
    );
    if (profile.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy thông tin giảng viên' });
    }
    const classes = await query(
      `SELECT c.class_code, co.course_name, co.credits, c.room, c.semester,
              (SELECT COUNT(*)::int FROM class_enrollments ce WHERE ce.class_code = c.class_code) AS student_count
       FROM classes c
       JOIN courses co ON c.course_code = co.course_code
       WHERE c.lecturer_id = $1
       ORDER BY co.course_name`,
      [lecturerId]
    );
    const cohorts = await query(
      `SELECT class_name FROM cohorts WHERE advisor_id = $1 ORDER BY class_name`,
      [lecturerId]
    );
    res.json({
      profile: profile.rows[0],
      classes: classes.rows,
      cohorts: cohorts.rows.map((r) => r.class_name),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPendingStudents,
  getMyStudents,
  approveStudent,
  rejectStudent,
  getStudentFaces,
  getReviewHistory,
  getMyClasses,
  getClassAttendance,
  getMyCohorts,
  getCohortAttendance,
  getMyProfile,
};
