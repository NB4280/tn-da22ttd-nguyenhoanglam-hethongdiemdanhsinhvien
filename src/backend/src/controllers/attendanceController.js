// Module điểm danh: xử lý check-in realtime + xem/sửa bản ghi
const { query } = require('../config/db');
const { recognize } = require('../services/aiService');
const { loadGallery } = require('../services/galleryService');
const { openWindowFields } = require('../utils/sessionWindow');
const { getAttendanceWindowConfig } = require('../services/settingsService');
const { ATTENDANCE_STATUS, ADAPTIVE } = require('../utils/constants');

// "Học thích nghi": thêm embedding của khung hình điểm danh THÀNH CÔNG + khớp rất
// chắc chắn vào gallery của SV (angle='auto'), giới hạn số lượng để tránh phình to
// và "đầu độc" dữ liệu. Best-effort: mọi lỗi đều nuốt, KHÔNG chặn điểm danh.
async function storeAdaptiveEmbedding(studentId, aiResult) {
  if (!ADAPTIVE.ENABLED) return;
  const { embedding, similarity, is_real } = aiResult;
  if (is_real === false) return;
  if (!Array.isArray(embedding) || embedding.length === 0) return;
  if (typeof similarity !== 'number' || similarity < ADAPTIVE.MIN_SIMILARITY) return;
  try {
    await query(
      `INSERT INTO face_embeddings (student_id, embedding, angle) VALUES ($1, $2, $3)`,
      [studentId, JSON.stringify(embedding), ADAPTIVE.ANGLE]
    );
    // Chỉ giữ lại MAX_PER_STUDENT bản 'auto' mới nhất (loại các bản cũ hơn)
    await query(
      `DELETE FROM face_embeddings
       WHERE student_id = $1 AND angle = $2
         AND embedding_id NOT IN (
           SELECT embedding_id FROM face_embeddings
           WHERE student_id = $1 AND angle = $2
           ORDER BY created_at DESC, embedding_id DESC
           LIMIT $3
         )`,
      [studentId, ADAPTIVE.ANGLE, ADAPTIVE.MAX_PER_STUDENT]
    );
  } catch (e) {
    console.warn('[Adaptive] Không lưu được embedding tự học:', e.message);
  }
}

// Ghi / cập nhật điểm danh cho MỘT sinh viên đã được nhận diện chắc chắn.
// Trả về { outcome, status, check_in_time } — KHÔNG gửi response (để checkIn gom nhiều mặt).
//   outcome: 'checked_in' (ghi mới) | 're_checked_in' (vắng→có mặt) | 'already' (đã điểm danh)
async function recordOneFace(session, face) {
  const { student_id, full_name } = face;

  // --- Chống điểm danh trùng ---
  const existingRecord = await query(
    `SELECT record_id, status, check_in_time
     FROM attendance_records
     WHERE session_id = $1 AND student_id = $2`,
    [session.session_id, student_id]
  );
  const prevRecord = existingRecord.rows[0] || null;

  // Đã có mặt / muộn rồi → không ghi lại. Riêng VẮNG (GV chỉnh tay) thì cho quét lại.
  if (prevRecord && prevRecord.status !== ATTENDANCE_STATUS.ABSENT) {
    return { outcome: 'already', status: prevRecord.status, check_in_time: prevRecord.check_in_time };
  }

  // --- Xác định đúng giờ hay muộn ---
  const now = new Date();
  const startTime = new Date(session.start_time);
  const lateThresholdMs = (session.late_threshold || 15) * 60 * 1000;
  const status = now - startTime > lateThresholdMs
    ? ATTENDANCE_STATUS.LATE
    : ATTENDANCE_STATUS.PRESENT;

  // --- Ghi / cập nhật attendance_records ---
  let record;
  if (prevRecord) {
    // SV bị GV đánh VẮNG trước đó → quét mặt điểm danh lại: cập nhật bản ghi cũ.
    record = await query(
      `UPDATE attendance_records
       SET check_in_time = NOW(), status = $1, is_modified = false, note = NULL
       WHERE record_id = $2
       RETURNING *`,
      [status, prevRecord.record_id]
    );
  } else {
    // UNIQUE(session_id, student_id) đảm bảo chống trùng atomic kể cả khi 2 frame
    // gửi gần như đồng thời vượt qua được pre-check ở trên.
    try {
      record = await query(
        `INSERT INTO attendance_records (session_id, student_id, check_in_time, status, is_modified)
         VALUES ($1, $2, NOW(), $3, false)
         RETURNING *`,
        [session.session_id, student_id, status]
      );
    } catch (insertErr) {
      // 23505 = unique_violation → SV đã được ghi bởi request song song
      if (insertErr.code === '23505') {
        return { outcome: 'already', status: null, check_in_time: null };
      }
      throw insertErr;
    }
  }

  // Học thích nghi: chỉ chạy ở lần ghi thành công (INSERT mới / absent→present).
  await storeAdaptiveEmbedding(student_id, face);

  return {
    outcome: prevRecord ? 're_checked_in' : 'checked_in',
    status,
    check_in_time: record.rows[0].check_in_time,
  };
}

// POST /api/attendance/check-in
// Nhận ảnh base64 từ camera → AI nhận diện ĐA MẶT → ghi điểm danh nhiều SV/khung.
// Gọi từ thiết bị GV; nhiều SV có thể cùng vào khung hình.
// Body: { image, session_id }
async function checkIn(req, res, next) {
  try {
    const { image, session_id } = req.body;

    if (!image || !session_id) {
      return res.status(400).json({ message: 'Thiếu thông tin: image và session_id là bắt buộc' });
    }

    // --- 1. Lấy thông tin buổi học ---
    const sessionResult = await query(
      `SELECT session_id, class_code, start_time, late_threshold, is_active
       FROM attendance_sessions
       WHERE session_id = $1`,
      [session_id]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy buổi điểm danh' });
    }

    const session = sessionResult.rows[0];

    if (!session.is_active) {
      return res.status(403).json({ message: 'Buổi điểm danh này đã đóng' });
    }

    // --- 2. Gọi AI Service nhận diện (đa mặt) ---
    // Self-heal: cache gallery ở AI có thể mất (AI restart / hết TTL / buổi >4h).
    // Khi đó recognize trả 404 → tự nạp lại gallery rồi thử lại 1 lần, thay vì
    // bắt GV phải đóng/mở lại buổi.
    let aiResult;
    try {
      aiResult = await recognize(image, Number(session_id));
    } catch (aiErr) {
      if (aiErr.statusCode === 404) {
        try {
          await loadGallery(session_id, session.class_code);
          aiResult = await recognize(image, Number(session_id));
        } catch (reloadErr) {
          // Lớp không còn SV duyệt → 422 rõ ràng; còn lại là lỗi AI/mạng.
          if (reloadErr.code === 'NO_APPROVED_STUDENTS') {
            return res.status(422).json({ message: reloadErr.message });
          }
          return res.status(reloadErr.statusCode || 502).json({
            message: reloadErr.message || 'Lỗi khi gọi AI Service',
          });
        }
      } else {
        return res.status(aiErr.statusCode || 502).json({
          message: aiErr.message || 'Lỗi khi gọi AI Service',
        });
      }
    }

    const aiFaces = Array.isArray(aiResult.faces) ? aiResult.faces : [];

    // Không phát hiện khuôn mặt nào
    if (aiFaces.length === 0) {
      return res.json({
        success: false,
        face_count: 0,
        faces: [],
        image_width: aiResult.image_width || 0,
        image_height: aiResult.image_height || 0,
        message: 'Không phát hiện khuôn mặt trong khung hình',
      });
    }

    // --- 3. Dedup trong khung: cùng SV xuất hiện >1 mặt → giữ mặt similarity cao nhất ---
    const bestByStudent = new Map(); // student_id → face
    for (const f of aiFaces) {
      if (f.matched && f.is_real && f.student_id) {
        const prev = bestByStudent.get(f.student_id);
        if (!prev || (f.similarity || 0) > (prev.similarity || 0)) {
          bestByStudent.set(f.student_id, f);
        }
      }
    }

    // --- 4. Xử lý từng mặt → dựng kết quả trả về (kèm bbox để vẽ khung) ---
    const faces = [];
    let newlyRecorded = 0;
    for (const f of aiFaces) {
      // Mặt lạ (không khớp SV nào)
      if (!f.matched || !f.student_id) {
        faces.push({ bbox: f.bbox, matched: false, reason: 'unknown' });
        continue;
      }
      // Khớp SV nhưng là ảnh giả
      if (!f.is_real) {
        faces.push({
          bbox: f.bbox, matched: true, is_real: false, reason: 'spoof',
          student_id: f.student_id, full_name: f.full_name,
        });
        continue;
      }
      // Mặt trùng SV không phải mặt tốt nhất trong khung → bỏ ghi, đánh dấu duplicate
      if (bestByStudent.get(f.student_id) !== f) {
        faces.push({
          bbox: f.bbox, matched: true, is_real: true, reason: 'duplicate',
          student_id: f.student_id, full_name: f.full_name,
        });
        continue;
      }

      // Ghi điểm danh cho SV này
      const r = await recordOneFace(session, f);
      if (r.outcome === 'checked_in' || r.outcome === 're_checked_in') newlyRecorded += 1;
      faces.push({
        bbox: f.bbox,
        matched: true,
        is_real: true,
        student_id: f.student_id,
        full_name: f.full_name,
        similarity: f.similarity,
        status: r.status,
        check_in_time: r.check_in_time,
        outcome: r.outcome, // 'checked_in' | 're_checked_in' | 'already'
        reason: r.outcome,
      });
    }

    res.json({
      success: true,
      face_count: aiFaces.length,
      newly_recorded: newlyRecorded,
      image_width: aiResult.image_width || 0,
      image_height: aiResult.image_height || 0,
      faces,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/attendance/sessions/:id/records
// Danh sách điểm danh của 1 buổi học (GV xem)
async function getSessionRecords(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: sessionId } = req.params;

    // Lấy thông tin buổi học — chỉ GV phụ trách lớp mới xem được (chống xem chéo lớp khác)
    const sessionResult = await query(
      `SELECT s.*, co.course_name, c.room, l.full_name AS lecturer_name
       FROM attendance_sessions s
       JOIN classes c ON s.class_code = c.class_code
       JOIN courses co ON c.course_code = co.course_code
       JOIN lecturers l ON c.lecturer_id = l.lecturer_id
       WHERE s.session_id = $1 AND c.lecturer_id = $2`,
      [sessionId, lecturerId]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy buổi điểm danh hoặc bạn không có quyền xem' });
    }

    // Lấy danh sách SV trong lớp + trạng thái điểm danh
    // LEFT JOIN để hiển thị cả SV vắng mặt (chưa có record)
    const recordsResult = await query(
      `SELECT
         s.student_id,
         s.full_name,
         s.class_name,
         ar.record_id,
         ar.check_in_time,
         ar.status,
         ar.is_modified,
         ar.note
       FROM class_enrollments ce
       JOIN students s ON ce.student_id = s.student_id
       LEFT JOIN attendance_records ar
         ON ar.student_id = s.student_id AND ar.session_id = $1
       WHERE ce.class_code = $2
       ORDER BY ar.check_in_time ASC NULLS LAST, s.full_name`,
      [sessionId, sessionResult.rows[0].class_code]
    );

    // Thống kê
    const stats = recordsResult.rows.reduce(
      (acc, r) => {
        const status = r.status || 'absent';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      },
      { present: 0, late: 0, absent: 0 }
    );

    const winCfg = await getAttendanceWindowConfig();
    res.json({
      session: { ...sessionResult.rows[0], ...openWindowFields(sessionResult.rows[0], winCfg) },
      stats,
      total: recordsResult.rows.length,
      records: recordsResult.rows,
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/attendance/records/:id
// GV sửa thủ công 1 bản ghi điểm danh
// Body: { status, note }
async function updateRecord(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { id: recordId } = req.params;
    const { status, note } = req.body;

    const validStatuses = Object.values(ATTENDANCE_STATUS);
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        message: `status không hợp lệ. Chỉ chấp nhận: ${validStatuses.join(', ')}`,
      });
    }

    // Kiểm tra record tồn tại và thuộc buổi học của GV này
    const ownerCheck = await query(
      `SELECT ar.record_id
       FROM attendance_records ar
       JOIN attendance_sessions s ON ar.session_id = s.session_id
       JOIN classes c ON s.class_code = c.class_code
       WHERE ar.record_id = $1 AND c.lecturer_id = $2`,
      [recordId, lecturerId]
    );

    if (ownerCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi hoặc bạn không có quyền sửa' });
    }

    const result = await query(
      `UPDATE attendance_records
       SET status = $1, note = $2, is_modified = true
       WHERE record_id = $3
       RETURNING *`,
      [status, note || null, recordId]
    );

    res.json({
      message: 'Cập nhật điểm danh thành công',
      record: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/attendance/records/manual
// GV thêm thủ công 1 bản ghi điểm danh cho SV vắng (chưa có record)
// Body: { session_id, student_id, status, note }
async function addManualRecord(req, res, next) {
  try {
    const lecturerId = req.user.id;
    const { session_id, student_id, status, note } = req.body;

    if (!session_id || !student_id || !status) {
      return res.status(400).json({ message: 'Thiếu thông tin: session_id, student_id, status' });
    }

    const validStatuses = Object.values(ATTENDANCE_STATUS);
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        message: `status không hợp lệ. Chỉ chấp nhận: ${validStatuses.join(', ')}`,
      });
    }

    // Kiểm tra buổi học thuộc GV (lấy luôn class_code để kiểm tra ghi danh)
    const sessionCheck = await query(
      `SELECT s.session_id, s.class_code FROM attendance_sessions s
       JOIN classes c ON s.class_code = c.class_code
       WHERE s.session_id = $1 AND c.lecturer_id = $2`,
      [session_id, lecturerId]
    );
    if (sessionCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Buổi học không tồn tại hoặc bạn không có quyền truy cập' });
    }

    // SV phải đã ghi danh vào lớp của buổi học này (tránh tạo bản ghi cho SV ngoài lớp)
    const enrolled = await query(
      'SELECT 1 FROM class_enrollments WHERE class_code = $1 AND student_id = $2',
      [sessionCheck.rows[0].class_code, student_id]
    );
    if (enrolled.rows.length === 0) {
      return res.status(400).json({ message: 'Sinh viên chưa ghi danh vào lớp học phần này' });
    }

    // Kiểm tra chưa có record
    const existing = await query(
      'SELECT record_id FROM attendance_records WHERE session_id = $1 AND student_id = $2',
      [session_id, student_id]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'Sinh viên đã có bản ghi điểm danh. Dùng PATCH để sửa' });
    }

    const result = await query(
      `INSERT INTO attendance_records (session_id, student_id, check_in_time, status, is_modified, note)
       VALUES ($1, $2, NOW(), $3, true, $4)
       RETURNING *`,
      [session_id, student_id, status, note || null]
    );

    res.status(201).json({
      message: 'Đã thêm bản ghi điểm danh thủ công',
      record: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { checkIn, getSessionRecords, updateRecord, addManualRecord };
