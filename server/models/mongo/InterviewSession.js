const mongoose = require('mongoose');

const interviewSessionSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    jobId: { type: String, required: true },
    jobTitle: { type: String, required: true },
    questions: [{ type: String }],
    answers: [{ type: String }],
    evaluations: [{
        score: { type: Number },
        feedback: { type: String },
        suggestions: { type: String }
    }],
    currentQuestionIndex: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    overallScore: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('InterviewSession', interviewSessionSchema);
