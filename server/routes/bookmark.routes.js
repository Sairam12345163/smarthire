const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { toggleBookmark, getBookmarkedJobs, getBookmarkStatuses } = require('../controllers/bookmark.controller');

router.post('/toggle', authMiddleware, roleMiddleware('candidate'), toggleBookmark);
router.get('/mine', authMiddleware, roleMiddleware('candidate'), getBookmarkedJobs);
router.get('/statuses', authMiddleware, roleMiddleware('candidate'), getBookmarkStatuses);

module.exports = router;
