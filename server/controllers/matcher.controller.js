const pool = require('../config/db.sql');
const ResumeBuilderData = require('../models/mongo/ResumeBuilderData');
const ResumeData = require('../models/mongo/ResumeData');
const { matchProfileToJob } = require('../services/claude.service');

const getMatchedJobs = async (req, res) => {
    const userId = req.user.id.toString();

    try {
        // 1. Fetch candidate's skills / profile text
        let skillsText = '';
        let skillsList = [];

        // Check ResumeBuilder first
        const resumeBuilder = await ResumeBuilderData.findOne({ userId });
        if (resumeBuilder) {
            skillsList = resumeBuilder.skills || [];
            skillsText = `Skills: ${skillsList.join(', ')}. Experience: ${resumeBuilder.workExperience.map(w => w.role + ' at ' + w.company).join('; ')}`;
        } else {
            // Check ResumeData (raw upload)
            const rawResume = await ResumeData.findOne({ candidateName: req.user.name }).sort({ uploadedAt: -1 });
            if (rawResume) {
                skillsList = rawResume.parsedSkills || [];
                skillsText = rawResume.extractedText || '';
            }
        }

        // Fallback if no resume uploaded/built yet
        if (!skillsText) {
            return res.json({
                message: "No profile or resume found. Build your resume or apply to jobs to see smart matches!",
                matches: []
            });
        }

        // 2. Fetch all jobs
        const jobsResult = await pool.query('SELECT * FROM jobs');
        const allJobs = jobsResult.rows;

        if (allJobs.length === 0) {
            return res.json({
                message: "No jobs available to match against today.",
                matches: []
            });
        }

        // 3. Score jobs (limit to first 10 jobs to prevent API rate limits, or use basic string comparison)
        const matchPromises = allJobs.slice(0, 10).map(async (job) => {
            const matchData = await matchProfileToJob(
                skillsText,
                job.required_skills || [],
                job.description
            );
            return {
                job,
                matchPercentage: matchData.matchPercentage,
                matchingSkills: matchData.matchingSkills,
                missingSkills: matchData.missingSkills,
                reason: matchData.reason
            };
        });

        const matches = await Promise.all(matchPromises);

        // Sort by match percentage descending
        matches.sort((a, b) => b.matchPercentage - a.matchPercentage);

        // Take top 3
        const topMatches = matches.slice(0, 3);

        res.json({
            message: `Your profile matches ${matches.length} jobs today!`,
            count: matches.length,
            matches: topMatches
        });

    } catch (err) {
        console.error('Error matching jobs:', err);
        res.status(500).json({ message: 'Server Error during job matching' });
    }
};

module.exports = {
    getMatchedJobs
};
