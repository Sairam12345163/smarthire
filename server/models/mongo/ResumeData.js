const mongoose = require('mongoose');

const resumeDataSchema = new mongoose.Schema({
    applicationId: { type: String, required: true },
    candidateName: { type: String },
    extractedText: { type: String },
    parsedSkills: [{ type: String }],
    experience: [{ type: String }],
    education: [{ type: String }],
    uploadedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ResumeData', resumeDataSchema);
