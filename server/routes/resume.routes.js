const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { generateResume, saveResume, getResume } = require('../controllers/resume.controller');

// All routes are protected and candidates only
router.post('/generate', authMiddleware, roleMiddleware('candidate'), generateResume);
router.post('/save', authMiddleware, roleMiddleware('candidate'), saveResume);
router.get('/mine', authMiddleware, roleMiddleware('candidate'), getResume);

module.exports = router;
