const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { getMatchedJobs } = require('../controllers/matcher.controller');

router.get('/', authMiddleware, roleMiddleware('candidate'), getMatchedJobs);

module.exports = router;
