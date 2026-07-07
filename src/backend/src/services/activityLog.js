// Nhật ký hoạt động (audit log). Best-effort: mọi lỗi đều nuốt, KHÔNG chặn thao tác chính.
const { query } = require('../config/db');

async function logActivity({ actorId, actorName, actorRole, action, entityType, entityId, detail }) {
  try {
    await query(
      `INSERT INTO activity_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, detail)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        actorId || null,
        actorName || null,
        actorRole || null,
        action,
        entityType || null,
        entityId != null ? String(entityId) : null,
        detail || null,
      ]
    );
  } catch (e) {
    console.warn('[activity] Không ghi được nhật ký:', e.message);
  }
}

// Tiện ích: lấy actor từ req.user (đã qua middleware authenticate).
function logFromReq(req, { action, entityType, entityId, detail }) {
  const u = req.user || {};
  return logActivity({ actorId: u.id, actorName: u.username, actorRole: u.role, action, entityType, entityId, detail });
}

module.exports = { logActivity, logFromReq };
