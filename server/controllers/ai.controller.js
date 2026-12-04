const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const pool = require('../config/db.sql');
const ResumeData = require('../models/mongo/ResumeData');
const AIResult = require('../models/mongo/AIResult');
const { analyzeResume } = require('../services/claude.service');
const { semanticScore } = require('../services/embedding.service');

const buildJobText = (job) => {
    const skillsText = Array.isArray(job.required_skills)
        ? job.required_skills.join(' ')
        : (job.required_skills || '');
    return `${job.job_title || job.title || ''} ${job.job_description || job.description || ''} ${skillsText}`.trim();
};

const extractResumeTextForApp = async (application) => {
    if (application.resume_url) {
        const resumePath = path.join(__dirname, '../uploads', application.resume_url);
        if (fs.existsSync(resumePath)) {
            const dataBuffer = fs.readFileSync(resumePath);
            const pdfData = await pdfParse(dataBuffer);
            return pdfData.text;
        }
    }
    const existingResumeData = await ResumeData.findOne({ applicationId: application.id.toString() }).lean();
    if (existingResumeData?.extractedText) {
        return existingResumeData.extractedText;
    }
    return null;
};

const analyzeApplication = async (req, res) => {
    const { applicationId } = req.params;
    const recruiter_id = req.user.id;

    try {
        // 1. Fetch application and job description from PostgreSQL
        const appQuery = await pool.query(`
      SELECT a.*, j.title AS job_title, j.description AS job_description, j.required_skills, j.recruiter_id, u.name AS candidate_name 
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      JOIN users u ON a.candidate_id = u.id
      WHERE a.id = $1
    `, [applicationId]);

        if (appQuery.rows.length === 0) {
            return res.status(404).json({ message: 'Application not found' });
        }

        const application = appQuery.rows[0];

        // Verify recruiter owns this job posting
        if (application.recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to analyze this application' });
        }

        if (!application.resume_url) {
            return res.status(400).json({ message: 'No resume attached to this application' });
        }

        // 2. Extract PDF Text
        const resumePath = path.join(__dirname, '../uploads', application.resume_url);
        if (!fs.existsSync(resumePath)) {
            return res.status(404).json({ message: 'Resume PDF missing on server disk' });
        }

        const dataBuffer = fs.readFileSync(resumePath);
        const pdfData = await pdfParse(dataBuffer);
        const resumeText = pdfData.text;

        // 3. Save raw extracted text to MongoDB
        const resumeData = new ResumeData({
            applicationId: application.id.toString(),
            candidateName: application.candidate_name,
            extractedText: resumeText
        });
        await resumeData.save();

        // 3b. Compute local semantic embedding score (isolated try/catch so Claude still runs on error)
        let computedSemanticScore = null;
        try {
            const jobText = buildJobText(application);
            computedSemanticScore = await semanticScore(resumeText, jobText);
        } catch (semanticErr) {
            console.error('Semantic score calculation failed (continuing with Claude analysis):', semanticErr);
        }

        // 4. Analyze via Claude API
        const aiResponse = await analyzeResume(resumeText, application.job_description);

        // 5. Save or update structured evaluation in MongoDB
        const updateFields = {
            applicationId: application.id.toString(),
            jobId: application.job_id.toString(),
            score: aiResponse.score,
            summary: aiResponse.summary,
            strengths: aiResponse.strengths,
            gaps: aiResponse.gaps,
            interviewQuestions: aiResponse.interviewQuestions,
            generatedAt: new Date()
        };
        if (computedSemanticScore !== null) {
            updateFields.semanticScore = computedSemanticScore;
        }

        const savedAIResult = await AIResult.findOneAndUpdate(
            { applicationId: application.id.toString() },
            { $set: updateFields },
            { upsert: true, new: true }
        );

        // 6. Tie the Mongo Object ID back into PostgreSQL
        await pool.query(
            'UPDATE applications SET ai_score = $1, mongo_result_id = $2 WHERE id = $3',
            [aiResponse.score, savedAIResult._id.toString(), application.id]
        );

        // 7. Save and emit real-time notification to recruiter
        const Notification = require('../models/mongo/Notification');
        const { sendNotification } = require('../config/socket');
        const notificationMsg = `AI analysis ready for candidate ${application.candidate_name}`;
        
        const notification = new Notification({
            userId: recruiter_id.toString(),
            type: 'ai_analysis_ready',
            message: notificationMsg,
            data: { 
                applicationId: application.id, 
                score: aiResponse.score,
                candidateName: application.candidate_name
            }
        });
        await notification.save();
        sendNotification(recruiter_id, notification);

        res.json(savedAIResult);

    } catch (err) {
        console.error('Error analyzing application:', err);
        res.status(500).json({ message: 'Server Error during AI analysis' });
    }
};

const getAIResult = async (req, res) => {
    const { applicationId } = req.params;

    try {
        const aiResult = await AIResult.findOne({ applicationId });
        if (!aiResult) {
            return res.status(404).json({ message: 'AI result not found for this application' });
        }

        res.json(aiResult);
    } catch (err) {
        console.error('Error fetching AI result:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const computeSemanticScore = async (req, res) => {
    const { applicationId } = req.params;
    const recruiter_id = req.user.id;

    try {
        const appQuery = await pool.query(`
      SELECT a.*, j.title AS job_title, j.description AS job_description, j.required_skills, j.recruiter_id, u.name AS candidate_name
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      JOIN users u ON a.candidate_id = u.id
      WHERE a.id = $1
    `, [applicationId]);

        if (appQuery.rows.length === 0) {
            return res.status(404).json({ message: 'Application not found' });
        }

        const application = appQuery.rows[0];
        if (application.recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to score this application' });
        }

        const resumeText = await extractResumeTextForApp(application);
        if (!resumeText) {
            return res.status(400).json({ message: 'No readable resume found for this application' });
        }

        const jobText = buildJobText(application);
        const score = await semanticScore(resumeText, jobText);

        const savedAIResult = await AIResult.findOneAndUpdate(
            { applicationId: application.id.toString() },
            {
                $set: {
                    applicationId: application.id.toString(),
                    jobId: application.job_id.toString(),
                    semanticScore: score
                }
            },
            { upsert: true, new: true }
        );

        if (!application.mongo_result_id) {
            await pool.query(
                'UPDATE applications SET mongo_result_id = $1 WHERE id = $2',
                [savedAIResult._id.toString(), application.id]
            );
        }

        res.json({
            applicationId: application.id,
            jobId: application.job_id,
            semanticScore: score,
            aiResult: savedAIResult
        });
    } catch (err) {
        console.error('Error computing semantic score:', err);
        res.status(500).json({ message: 'Server Error during semantic matching' });
    }
};

const rankApplicantsBySemantic = async (req, res) => {
    const { jobId } = req.params;
    const recruiter_id = req.user.id;

    try {
        const jobCheck = await pool.query('SELECT * FROM jobs WHERE id = $1', [jobId]);
        if (jobCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }
        if (jobCheck.rows[0].recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to rank applicants for this job' });
        }

        const [appsRes, aiResults] = await Promise.all([
            pool.query(`
                SELECT a.*, u.name AS candidate_name, u.email AS candidate_email,
                       u.profile_photo AS candidate_photo, u.phone AS candidate_phone,
                       u.location AS candidate_location, u.linkedin AS candidate_linkedin,
                       u.bio AS candidate_bio
                FROM applications a
                JOIN users u ON a.candidate_id = u.id
                WHERE a.job_id = $1
                ORDER BY a.created_at DESC
            `, [jobId]),
            AIResult.find({ jobId: jobId.toString() }).lean()
        ]);

        const aiMap = new Map();
        aiResults.forEach((doc) => {
            aiMap.set(doc.applicationId.toString(), doc);
        });

        const ranked = appsRes.rows.map((app) => {
            const aiDoc = aiMap.get(app.id.toString());
            const semScore = typeof aiDoc?.semanticScore === 'number' ? aiDoc.semanticScore : null;
            const claudeScore = typeof app.ai_score === 'number'
                ? app.ai_score
                : (typeof aiDoc?.score === 'number' ? aiDoc.score : null);

            return {
                ...app,
                job_title: jobCheck.rows[0].title,
                job_location: jobCheck.rows[0].location,
                semanticScore: semScore,
                semantic_score: semScore,
                claudeScore,
                ai_score: claudeScore
            };
        });

        ranked.sort((a, b) => (b.semanticScore ?? -1) - (a.semanticScore ?? -1));

        res.json(ranked);
    } catch (err) {
        console.error('Error ranking applicants by semantic match:', err);
        res.status(500).json({ message: 'Server Error during applicant ranking' });
    }
};

module.exports = {
    analyzeApplication,
    getAIResult,
    computeSemanticScore,
    rankApplicantsBySemantic
};
