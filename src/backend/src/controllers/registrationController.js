// Module Registration: sinh viên đăng ký khuôn mặt
// SV ngồi trước camera → gửi ảnh base64 → AI trích embedding → lưu DB → chờ GV duyệt
const { query, withTransaction } = require('../config/db');
const { extractFace } = require('../services/aiService');
const { REGISTRATION_STATUS, FACE_ANGLES } = require('../utils/constants');

// GET /api/registration/active
// Kiểm tra đợt đăng ký đang mở (public với SV đã đăng nhập)
// Trả về thông tin đợt + trạng thái đăng ký hiện tại của SV
async function getActiveSession(req, res, next) {
  try {
    // Lấy đợt đang mở và còn trong thời hạn
    const sessionResult = await query(
      `SELECT reg_session_id, title, start_date, end_date, is_active
       FROM registration_sessions
       WHERE is_active = true
         AND NOW() BETWEEN start_date AND end_date
       LIMIT 1`
    );

    if (sessionResult.rows.length === 0) {
      return res.json({
        has_active_session: false,
        message: 'Hiện không có đợt đăng ký khuôn mặt nào đang mở',
      });
    }

    const activeSession = sessionResult.rows[0];

    // Lấy trạng thái đăng ký hiện tại của SV đang đăng nhập
    const studentResult = await query(
      `SELECT registration_status, rejection_reason, updated_at
       FROM students WHERE student_id = $1`,
      [req.user.id]
    );

    const student = studentResult.rows[0];

    res.json({
      has_active_session: true,
      session: activeSession,
      my_registration_status: student?.registration_status || null,
      my_rejection_reason: student?.rejection_reason || null,
      my_registration_updated_at: student?.updated_at || null,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/registration/scan
// SV gửi 5 ảnh base64 (5 góc mặt) từ camera để đăng ký khuôn mặt đa góc.
// Body: { images: [{ angle: 'front'|'left'|'right'|'up'|'down', image: "base64..." }, ...] }
async function scanFace(req, res, next) {
  try {
    const studentId = req.user.id;
    const { images } = req.body;

    // --- 0. Validate payload đa góc ---
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ message: 'Thiếu dữ liệu ảnh (images)' });
    }

    // Phải đủ đúng các góc trong FACE_ANGLES (không thiếu, không trùng, không lạ)
    const provided = images.map((it) => it && it.angle);
    const missing = FACE_ANGLES.filter((a) => !provided.includes(a));
    const invalid = provided.filter((a) => !FACE_ANGLES.includes(a));
    const hasAllImages = images.every((it) => it && typeof it.image === 'string' && it.image.length > 0);

    if (missing.length > 0 || invalid.length > 0 || images.length !== FACE_ANGLES.length || !hasAllImages) {
      return res.status(400).json({
        message: `Cần đủ ${FACE_ANGLES.length} góc mặt: ${FACE_ANGLES.join(', ')}`,
        required_angles: FACE_ANGLES,
        missing_angles: missing,
      });
    }

    // --- 1. Kiểm tra trạng thái đăng ký hiện tại của SV ---
    const studentResult = await query(
      `SELECT registration_status FROM students WHERE student_id = $1`,
      [studentId]
    );

    if (studentResult.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy thông tin sinh viên' });
    }

    const { registration_status } = studentResult.rows[0];

    if (registration_status === REGISTRATION_STATUS.PENDING) {
      return res.status(409).json({
        message: 'Bạn đã đăng ký khuôn mặt và đang chờ giảng viên duyệt',
        registration_status,
      });
    }

    if (registration_status === REGISTRATION_STATUS.APPROVED) {
      return res.status(409).json({
        message: 'Khuôn mặt của bạn đã được duyệt. Không thể đăng ký lại',
        registration_status,
      });
    }

    // --- 2. Kiểm tra đợt đăng ký đang mở ---
    const sessionResult = await query(
      `SELECT reg_session_id, title
       FROM registration_sessions
       WHERE is_active = true
         AND NOW() BETWEEN start_date AND end_date
       LIMIT 1`
    );

    if (sessionResult.rows.length === 0) {
      return res.status(403).json({
        message: 'Hiện không có đợt đăng ký khuôn mặt nào đang mở',
      });
    }

    // --- 3. Gọi AI trích embedding cho TỪNG góc (theo thứ tự FACE_ANGLES) ---
    // Chạy hết AI rồi mới mở transaction (không giữ DB client xuyên suốt các call mạng).
    // Lỗi ở góc nào → trả 422 nêu rõ góc đó, CHƯA ghi DB gì cả.
    const extracted = []; // [{ angle, embedding }]
    for (const angle of FACE_ANGLES) {
      const { image } = images.find((it) => it.angle === angle);

      let aiResult;
      try {
        aiResult = await extractFace(image);
      } catch (aiErr) {
        return res.status(aiErr.statusCode || 502).json({
          message: aiErr.message || 'Lỗi khi xử lý ảnh từ AI Service',
          failed_angle: angle,
        });
      }

      if (!aiResult.face_detected) {
        return res.status(422).json({
          message: 'Không phát hiện khuôn mặt. Vui lòng chụp lại với ánh sáng đủ và nhìn đúng hướng',
          failed_angle: angle,
        });
      }
      if (!aiResult.is_real) {
        return res.status(422).json({
          message: 'Phát hiện ảnh giả mạo. Vui lòng dùng khuôn mặt thật trước camera',
          failed_angle: angle,
        });
      }
      if (!aiResult.embedding || aiResult.embedding.length === 0) {
        return res.status(502).json({
          message: 'AI Service không trả về embedding hợp lệ',
          failed_angle: angle,
        });
      }

      // bbox (nếu AI trả) → dùng để GV xem vùng mặt đã cắt thay vì cả khung hình
      extracted.push({ angle, embedding: aiResult.embedding, bbox: aiResult.bbox || null });
    }

    // --- 4. Ghi DB trong 1 transaction: xóa dữ liệu cũ → ghi embedding + ảnh mới → set pending ---
    await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM face_embeddings WHERE student_id = $1`,
        [studentId]
      );
      // Xóa ảnh đăng ký cũ (nếu đăng ký lại) rồi lưu 5 ảnh mới để GV xem & đối chiếu
      await client.query(
        `DELETE FROM face_images WHERE student_id = $1`,
        [studentId]
      );

      for (const { angle, embedding } of extracted) {
        await client.query(
          `INSERT INTO face_embeddings (student_id, embedding, angle)
           VALUES ($1, $2, $3)`,
          [studentId, JSON.stringify(embedding), angle]
        );
      }

      // Lưu ảnh gốc + bbox từng góc (base64) — GV sẽ xem vùng mặt đã cắt theo bbox
      for (const { angle, bbox } of extracted) {
        const { image } = images.find((it) => it.angle === angle);
        await client.query(
          `INSERT INTO face_images (student_id, angle, image, bbox)
           VALUES ($1, $2, $3, $4)`,
          [studentId, angle, image, bbox ? JSON.stringify(bbox) : null]
        );
      }

      await client.query(
        `UPDATE students
         SET registration_status = $1,
             rejection_reason = NULL,
             updated_at = NOW()
         WHERE student_id = $2`,
        [REGISTRATION_STATUS.PENDING, studentId]
      );
    });

    res.json({
      message: 'Đăng ký khuôn mặt thành công! Vui lòng chờ giảng viên xét duyệt',
      registration_status: REGISTRATION_STATUS.PENDING,
      angles_registered: extracted.length,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/registration/status
// SV xem trạng thái đăng ký khuôn mặt của mình
async function getMyRegistrationStatus(req, res, next) {
  try {
    const result = await query(
      `SELECT registration_status, rejection_reason, updated_at
       FROM students WHERE student_id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy thông tin sinh viên' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

module.exports = { getActiveSession, scanFace, getMyRegistrationStatus };
