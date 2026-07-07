// Module Cohort: quản lý lớp sinh hoạt + cố vấn học tập (admin).
// Mỗi lớp sinh hoạt có 1 cố vấn; cố vấn chịu trách nhiệm duyệt mặt SV trong lớp.
const { query, withTransaction } = require('../config/db');
const { logFromReq } = require('../services/activityLog');

// POST /api/admin/cohorts
// Body: { class_name, advisor_id }
async function createCohort(req, res, next) {
  try {
    const { class_name, advisor_id } = req.body;
    if (!class_name || !advisor_id) {
      return res.status(400).json({ message: 'Thiếu thông tin: class_name, advisor_id là bắt buộc' });
    }

    const existed = await query('SELECT class_name FROM cohorts WHERE class_name = $1', [class_name]);
    if (existed.rows.length > 0) {
      return res.status(409).json({ message: 'Lớp sinh hoạt đã tồn tại' });
    }

    const advisor = await query('SELECT lecturer_id FROM lecturers WHERE lecturer_id = $1', [advisor_id]);
    if (advisor.rows.length === 0) {
      return res.status(400).json({ message: 'advisor_id (cố vấn) không tồn tại' });
    }

    const result = await query(
      `INSERT INTO cohorts (class_name, advisor_id) VALUES ($1, $2)
       RETURNING class_name, advisor_id, created_at`,
      [class_name, advisor_id]
    );
    logFromReq(req, { action: 'create_cohort', entityType: 'cohort', entityId: class_name, detail: `Tạo lớp sinh hoạt ${class_name}` });
    res.status(201).json({ message: 'Tạo lớp sinh hoạt thành công', cohort: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// POST /api/admin/cohorts/bulk
// Body: { cohorts: [{ class_name, advisor_id }, ...] }
async function createBulkCohorts(req, res, next) {
  try {
    const { cohorts } = req.body;
    if (!Array.isArray(cohorts) || cohorts.length === 0) {
      return res.status(400).json({ message: 'cohorts phải là mảng và không được rỗng' });
    }

    const [existRows, lecRows] = await Promise.all([
      query('SELECT class_name FROM cohorts'),
      query('SELECT lecturer_id FROM lecturers'),
    ]);
    const existSet = new Set(existRows.rows.map((r) => r.class_name));
    const lecSet = new Set(lecRows.rows.map((r) => r.lecturer_id));
    const seen = new Set();

    const created = [];
    const errors = [];

    for (let i = 0; i < cohorts.length; i++) {
      const row = cohorts[i] || {};
      const class_name = String(row.class_name ?? '').trim();
      const advisor_id = String(row.advisor_id ?? '').trim();

      try {
        if (!class_name || !advisor_id) throw new Error('Thiếu trường bắt buộc (class_name, advisor_id)');
        if (!lecSet.has(advisor_id)) throw new Error(`Cố vấn "${advisor_id}" không tồn tại`);
        if (existSet.has(class_name) || seen.has(class_name)) throw new Error('Lớp sinh hoạt đã tồn tại');

        await query(
          `INSERT INTO cohorts (class_name, advisor_id) VALUES ($1, $2)`,
          [class_name, advisor_id]
        );
        seen.add(class_name);
        created.push({ id: class_name, class_name });
      } catch (e) {
        errors.push({ row: i + 1, id: class_name || null, class_name: class_name || null, reason: e.message });
      }
    }

    if (created.length) logFromReq(req, { action: 'create_cohort', entityType: 'cohort', detail: `Nhập hàng loạt ${created.length} lớp sinh hoạt` });
    res.status(201).json({
      message: `Tạo thành công ${created.length}/${cohorts.length} lớp sinh hoạt`,
      created_count: created.length,
      created,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/cohorts — danh sách lớp sinh hoạt kèm tên cố vấn + sĩ số
async function listCohorts(req, res, next) {
  try {
    const result = await query(
      `SELECT
         co.class_name,
         co.advisor_id,
         l.full_name AS advisor_name,
         COUNT(s.student_id)::int AS student_count
       FROM cohorts co
       LEFT JOIN lecturers l ON l.lecturer_id = co.advisor_id
       LEFT JOIN students s ON s.class_name = co.class_name
       GROUP BY co.class_name, co.advisor_id, l.full_name
       ORDER BY co.class_name`
    );
    res.json({ cohorts: result.rows });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/cohorts/:class_name — đổi cố vấn
// Body: { advisor_id }
// Đồng bộ luôn students.lecturer_id của lớp này để giữ nhất quán.
async function updateCohort(req, res, next) {
  try {
    const { class_name } = req.params;
    const { advisor_id } = req.body;
    if (!advisor_id) {
      return res.status(400).json({ message: 'Thiếu advisor_id' });
    }

    const existed = await query('SELECT class_name FROM cohorts WHERE class_name = $1', [class_name]);
    if (existed.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp sinh hoạt' });
    }

    const advisor = await query('SELECT lecturer_id FROM lecturers WHERE lecturer_id = $1', [advisor_id]);
    if (advisor.rows.length === 0) {
      return res.status(400).json({ message: 'advisor_id (cố vấn) không tồn tại' });
    }

    const cohort = await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE cohorts SET advisor_id = $1 WHERE class_name = $2
         RETURNING class_name, advisor_id`,
        [advisor_id, class_name]
      );
      // Đồng bộ cố vấn xuống các SV trong lớp (denormalized students.lecturer_id)
      await client.query(
        `UPDATE students SET lecturer_id = $1, updated_at = NOW() WHERE class_name = $2`,
        [advisor_id, class_name]
      );
      return upd.rows[0];
    });

    res.json({ message: 'Đã cập nhật cố vấn lớp sinh hoạt', cohort });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/admin/cohorts/:class_name — chỉ xóa khi không còn SV nào thuộc lớp
async function deleteCohort(req, res, next) {
  try {
    const { class_name } = req.params;

    const students = await query('SELECT 1 FROM students WHERE class_name = $1 LIMIT 1', [class_name]);
    if (students.rows.length > 0) {
      return res.status(409).json({ message: 'Không thể xóa: vẫn còn sinh viên thuộc lớp sinh hoạt này' });
    }

    const result = await query('DELETE FROM cohorts WHERE class_name = $1 RETURNING class_name', [class_name]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp sinh hoạt' });
    }
    logFromReq(req, { action: 'delete_cohort', entityType: 'cohort', entityId: class_name, detail: `Xóa lớp sinh hoạt ${class_name}` });
    res.json({ message: 'Đã xóa lớp sinh hoạt', class_name });
  } catch (err) {
    next(err);
  }
}

module.exports = { createCohort, createBulkCohorts, listCohorts, updateCohort, deleteCohort };
