const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    userId: { type: String, required: true }, // Candidate or recruiter ID
    type: { type: String, required: true }, // 'application_received', 'status_updated', 'ai_analysis_ready', 'interview_scheduled'
    message: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed }, // Additional info (jobId, applicationId, etc.)
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', notificationSchema);
