const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const pool = require('../config/db.sql');
const ResumeData = require('../models/mongo/ResumeData');
const AIResult = require('../models/mongo/AIResult');
const Notification = require('../models/mongo/Notification');
const { sendNotification } = require('../config/socket');
const { parseResumeText } = require('../services/claude.service');

const applyToJob = async (req, res) => {
    const { job_id, cover_letter } = req.body;
    const candidate_id = req.user.id;
    const resume_url = req.file ? req.file.filename : null;

    if (!resume_url) {
        return res.status(400).json({ message: 'Resume PDF is required' });
    }

    if (!job_id) {
        return res.status(400).json({ message: 'job_id is required' });
    }

    try {
        // Check if candidate already applied
        const existingApplication = await pool.query(
            'SELECT * FROM applications WHERE job_id = $1 AND candidate_id = $2',
            [job_id, candidate_id]
        );

        if (existingApplication.rows.length > 0) {
            return res.status(400).json({ message: 'You have already applied for this job' });
        }

        // Fetch job and recruiter details
        const jobQuery = await pool.query('SELECT title, recruiter_id FROM jobs WHERE id = $1', [job_id]);
        if (jobQuery.rows.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }
        const jobTitle = jobQuery.rows[0].title;
        const recruiterId = jobQuery.rows[0].recruiter_id;

        // Insert application record in PostgreSQL
        const result = await pool.query(
            'INSERT INTO applications (job_id, candidate_id, resume_url, cover_letter) VALUES ($1, $2, $3, $4) RETURNING *',
            [job_id, candidate_id, resume_url, cover_letter]
        );

        const application = result.rows[0];

        // 2. Parse resume PDF
        const resumePath = path.join(__dirname, '../uploads', resume_url);
        let parsedResult = { name: req.user.name, skills: [], experience: [], education: [] };
        
        if (fs.existsSync(resumePath)) {
            try {
                const dataBuffer = fs.readFileSync(resumePath);
                const pdfData = await pdfParse(dataBuffer);
                const resumeText = pdfData.text;

                // Call Claude Resume Parser
                parsedResult = await parseResumeText(resumeText);
                
                // Save extracted text and structured data to MongoDB
                const resumeData = new ResumeData({
                    applicationId: application.id.toString(),
                    candidateName: parsedResult.name || req.user.name,
                    extractedText: resumeText,
                    parsedSkills: parsedResult.skills || [],
                    experience: parsedResult.experience || [],
                    education: parsedResult.education || []
                });
                await resumeData.save();
            } catch (parseErr) {
                console.error('Error parsing PDF/Claude Resume Parsing:', parseErr);
            }
        }

        // 3. Save and emit real-time notification to Recruiter
        const notificationMsg = `New application from ${req.user.name} for "${jobTitle}"`;
        const notification = new Notification({
            userId: recruiterId.toString(),
            type: 'application_received',
            message: notificationMsg,
            data: { 
                applicationId: application.id, 
                jobId: job_id,
                candidateName: req.user.name,
                jobTitle: jobTitle
            }
        });
        await notification.save();
        sendNotification(recruiterId, notification);

        // Return parsed skills back to candidate so UI can display "We found these skills in your resume"
        res.status(201).json({
            application,
            parsedSkills: parsedResult.skills || [],
            parsedName: parsedResult.name || req.user.name,
            experience: parsedResult.experience || [],
            education: parsedResult.education || []
        });

    } catch (err) {
        console.error('Error applying to job:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getApplicationsByJob = async (req, res) => {
    const { jobId } = req.params;
    const reqJobId = jobId || req.params.job_id;
    const recruiter_id = req.user.id; // from authMiddleware

    try {
        // Verify recruiter owns this job
        const jobCheck = await pool.query('SELECT * FROM jobs WHERE id = $1', [reqJobId]);
        if (jobCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }
        if (jobCheck.rows[0].recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to view applications for this job' });
        }

        const [result, aiResults] = await Promise.all([
            pool.query(`
      SELECT a.*, u.name AS candidate_name, u.email AS candidate_email,
             u.profile_photo AS candidate_photo, u.phone AS candidate_phone,
             u.location AS candidate_location, u.linkedin AS candidate_linkedin,
             u.bio AS candidate_bio
      FROM applications a
      JOIN users u ON a.candidate_id = u.id
      WHERE a.job_id = $1
      ORDER BY a.created_at DESC
    `, [reqJobId]),
            AIResult.find({ jobId: reqJobId.toString() }).select('applicationId semanticScore score').lean()
        ]);

        const aiMap = new Map();
        aiResults.forEach((doc) => {
            aiMap.set(doc.applicationId.toString(), doc);
        });

        const enrichedRows = result.rows.map((row) => {
            const aiDoc = aiMap.get(row.id.toString());
            const semScore = typeof aiDoc?.semanticScore === 'number' ? aiDoc.semanticScore : null;
            return {
                ...row,
                semanticScore: semScore,
                semantic_score: semScore
            };
        });

        res.json(enrichedRows);
    } catch (err) {
        console.error('Error fetching applications for job:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getCandidateApplications = async (req, res) => {
    const candidate_id = req.user.id;

    try {
        const result = await pool.query(`
      SELECT a.*, j.title AS job_title, j.location AS job_location,
             j.description AS job_description, j.required_skills,
             COALESCE(r.company_name, r.name, 'SmartHire Partner') AS company,
             r.profile_photo AS recruiter_photo
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      JOIN users r ON j.recruiter_id = r.id
      WHERE a.candidate_id = $1
      ORDER BY a.created_at DESC
    `, [candidate_id]);

        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching candidate applications:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const updateStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const recruiter_id = req.user.id;

    const validStatuses = ['applied', 'reviewed', 'interview', 'accepted', 'rejected'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
    }

    try {
        // Verify application exists and belongs to a job owned by the recruiter
        const appCheck = await pool.query(`
      SELECT a.*, j.recruiter_id, j.title as job_title, c.name as candidate_name 
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      JOIN users c ON a.candidate_id = c.id
      WHERE a.id = $1
    `, [id]);

        if (appCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Application not found' });
        }

        const app = appCheck.rows[0];

        if (app.recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to update this application' });
        }

        const result = await pool.query(
            'UPDATE applications SET status = $1 WHERE id = $2 RETURNING *',
            [status, id]
        );

        // Save and emit real-time notification to the Candidate
        const msg = `Your application status for "${app.job_title}" changed to ${status}`;
        const notification = new Notification({
            userId: app.candidate_id.toString(),
            type: 'status_updated',
            message: msg,
            data: { applicationId: id, status, jobTitle: app.job_title }
        });
        await notification.save();
        sendNotification(app.candidate_id, notification);

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error updating application status:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    applyToJob,
    getApplicationsByJob,
    getCandidateApplications,
    updateStatus
};
