const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
    getAllJobs,
    getJobById,
    createJob,
    updateJob,
    deleteJob
} = require('../controllers/job.controller');

router.get('/', getAllJobs);
router.get('/:id', getJobById);

// Protected recruiter routes
router.post('/', authMiddleware, roleMiddleware('recruiter'), createJob);
router.put('/:id', authMiddleware, roleMiddleware('recruiter'), updateJob);
router.delete('/:id', authMiddleware, roleMiddleware('recruiter'), deleteJob);

module.exports = router;
