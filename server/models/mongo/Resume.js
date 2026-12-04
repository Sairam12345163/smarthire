const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
    candidateId: { type: String, required: true },
    personalInfo: {
        name: { type: String, default: '' },
        email: { type: String, default: '' },
        phone: { type: String, default: '' },
        linkedin: { type: String, default: '' },
        location: { type: String, default: '' }
    },
    summary: { type: String, default: '' },
    experience: [{
        company: { type: String, default: '' },
        role: { type: String, default: '' },
        duration: { type: String, default: '' },
        description: { type: String, default: '' },
        enhancedDescription: { type: String, default: '' }
    }],
    education: [{
        institution: { type: String, default: '' },
        degree: { type: String, default: '' },
        year: { type: String, default: '' }
    }],
    skills: [{ type: String }],
    suggestedSkills: [{ type: String }],
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Resume', resumeSchema);
