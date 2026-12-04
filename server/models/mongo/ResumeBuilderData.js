const mongoose = require('mongoose');

const resumeBuilderSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    personalInfo: {
        name: { type: String },
        email: { type: String },
        phone: { type: String },
        linkedin: { type: String }
    },
    workExperience: [{
        company: { type: String },
        role: { type: String },
        startDate: { type: String },
        endDate: { type: String },
        description: { type: String }
    }],
    education: [{
        school: { type: String },
        degree: { type: String },
        startDate: { type: String },
        endDate: { type: String }
    }],
    skills: [{ type: String }],
    summary: { type: String },
    updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ResumeBuilderData', resumeBuilderSchema);
