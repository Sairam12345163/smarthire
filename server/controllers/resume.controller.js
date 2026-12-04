const Resume = require('../models/mongo/Resume');
const { generateResumeAI } = require('../services/claude.service');

const generateResume = async (req, res) => {
    const { personalInfo, experience, education, skills } = req.body;
    try {
        const enhancedData = await generateResumeAI({ personalInfo, experience, education, skills });
        res.json(enhancedData);
    } catch (err) {
        console.error('Error generating AI resume:', err);
        res.status(500).json({ message: 'Server Error during AI generation' });
    }
};

const saveResume = async (req, res) => {
    const candidateId = req.user.id.toString();
    const { personalInfo, experience, education, skills, summary, suggestedSkills } = req.body;

    try {
        let resume = await Resume.findOne({ candidateId });
        if (resume) {
            resume.personalInfo = personalInfo;
            resume.experience = experience;
            resume.education = education;
            resume.skills = skills;
            resume.summary = summary;
            resume.suggestedSkills = suggestedSkills;
            await resume.save();
        } else {
            resume = new Resume({
                candidateId,
                personalInfo,
                experience,
                education,
                skills,
                summary,
                suggestedSkills
            });
            await resume.save();
        }
        res.status(200).json(resume);
    } catch (err) {
        console.error('Error saving resume:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getResume = async (req, res) => {
    const candidateId = req.user.id.toString();
    try {
        const resume = await Resume.findOne({ candidateId });
        if (!resume) {
            return res.status(404).json({ message: 'Resume not found' });
        }
        res.json(resume);
    } catch (err) {
        console.error('Error fetching resume:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    generateResume,
    saveResume,
    getResume
};
