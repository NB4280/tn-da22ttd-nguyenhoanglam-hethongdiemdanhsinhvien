// Routes điểm danh
// check-in: lecturer role (GV đứng lớp, dùng thiết bị của mình)
// records: lecturer role (xem + sửa)
const express = require('express');
const {
  checkIn,
  getSessionRecords,
  updateRecord,
  addManualRecord,
} = require('../controllers/attendanceController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

// Check-in: GV thực hiện (camera trên thiết bị của GV)
router.post(
  '/check-in',
  authorize(ROLES.LECTURER),
  checkIn
);

// Xem danh sách điểm danh 1 buổi (GV xem lớp mình)
router.get(
  '/sessions/:id/records',
  authorize(ROLES.LECTURER),
  getSessionRecords
);

// Sửa 1 bản ghi điểm danh thủ công
router.patch(
  '/records/:id',
  authorize(ROLES.LECTURER),
  updateRecord
);

// Thêm bản ghi điểm danh thủ công (cho SV vắng)
router.post(
  '/records/manual',
  authorize(ROLES.LECTURER),
  addManualRecord
);

module.exports = router;
