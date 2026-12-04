const mongoose = require('mongoose');

const aiResultSchema = new mongoose.Schema({
    applicationId: { type: String, required: true },
    jobId: { type: String, required: true },
    score: { type: Number },
    semanticScore: { type: Number },
    summary: { type: String },
    strengths: [{ type: String }],
    gaps: [{ type: String }],
    interviewQuestions: [{ type: String }],
    generatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AIResult', aiResultSchema);
