const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { generateQuestions, evaluateAnswer, startSession, submitAnswer, getSessionDetails, saveSession, getHistory } = require('../controllers/interview.controller');

// New direct endpoints
router.post('/questions', authMiddleware, roleMiddleware('candidate'), generateQuestions);
router.post('/evaluate', authMiddleware, roleMiddleware('candidate'), evaluateAnswer);
router.post('/session', authMiddleware, roleMiddleware('candidate'), saveSession);
router.get('/history', authMiddleware, roleMiddleware('candidate'), getHistory);

// Legacy endpoints
router.post('/start', authMiddleware, roleMiddleware('candidate'), startSession);
router.post('/submit', authMiddleware, roleMiddleware('candidate'), submitAnswer);
router.get('/:id', authMiddleware, getSessionDetails);

module.exports = router;
