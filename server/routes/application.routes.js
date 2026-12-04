const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const role = require('../middleware/role.middleware');
const upload = require('../middleware/upload.middleware');
const {
    applyToJob,
    getApplicationsByJob,
    getCandidateApplications,
    updateStatus
} = require('../controllers/application.controller');

// Candidate applies to job
router.post('/',
    auth,
    role('candidate'),
    upload.single('resume'),
    applyToJob
);

// Recruiter sees all applicants for a job
router.get('/job/:jobId',
    auth,
    role('recruiter'),
    getApplicationsByJob
);

// Candidate sees their own applications
router.get('/mine',
    auth,
    role('candidate'),
    getCandidateApplications
);

// Recruiter updates application status
router.put('/:id/status',
    auth,
    role('recruiter'),
    updateStatus
);

module.exports = router;