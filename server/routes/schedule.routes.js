const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { proposeSlots, confirmSlot, getSlotsForUser } = require('../controllers/schedule.controller');

router.post('/propose', authMiddleware, roleMiddleware('recruiter'), proposeSlots);
router.post('/confirm', authMiddleware, confirmSlot);
router.get('/', authMiddleware, getSlotsForUser);

module.exports = router;
