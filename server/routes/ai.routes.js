const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
    analyzeApplication,
    getAIResult,
    computeSemanticScore,
    rankApplicantsBySemantic
} = require('../controllers/ai.controller');

// Recruiter triggers the analysis 
router.post('/analyze/:applicationId', authMiddleware, roleMiddleware('recruiter'), analyzeApplication);

// Recruiter computes local embedding semantic match score without Claude
router.post('/semantic/:applicationId', authMiddleware, roleMiddleware('recruiter'), computeSemanticScore);

// Recruiter gets applicants ranked by semantic match score
router.get('/rank/:jobId', authMiddleware, roleMiddleware('recruiter'), rankApplicantsBySemantic);

// Getting result is generally protected 
router.get('/result/:applicationId', authMiddleware, getAIResult);

module.exports = router;
