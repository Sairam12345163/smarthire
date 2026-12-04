const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../config/db.sql');
const Resume = require('../models/mongo/Resume');
const ResumeBuilderData = require('../models/mongo/ResumeBuilderData');
const InterviewSession = require('../models/mongo/InterviewSession');
const Notification = require('../models/mongo/Notification');
const AIResult = require('../models/mongo/AIResult');

const USER_PROFILE_COLUMNS = `
    id, name, email, role, profile_photo, phone, bio, location,
    linkedin, company_name, company_website, email_notifications,
    profile_views, created_at
`;

const deleteOldProfilePhoto = (photoPath) => {
    if (!photoPath || !photoPath.includes('/uploads/profiles/')) return;
    const filename = path.basename(photoPath);
    const fullPath = path.join(__dirname, '../uploads/profiles', filename);
    if (fs.existsSync(fullPath)) {
        try {
            fs.unlinkSync(fullPath);
        } catch (err) {
            console.warn('Could not delete old profile photo:', err.message);
        }
    }
};

const uploadPhoto = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'Please select an image file (JPEG, PNG, or WebP, max 2MB).' });
    }

    const userId = req.user.id;
    const photoUrl = `/uploads/profiles/${req.file.filename}`;

    try {
        const existing = await pool.query('SELECT profile_photo FROM users WHERE id = $1', [userId]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        const oldPhoto = existing.rows[0].profile_photo;

        const updated = await pool.query(
            `UPDATE users SET profile_photo = $1 WHERE id = $2 RETURNING ${USER_PROFILE_COLUMNS}`,
            [photoUrl, userId]
        );

        if (oldPhoto && oldPhoto !== photoUrl) {
            deleteOldProfilePhoto(oldPhoto);
        }

        res.json({
            message: 'Profile photo updated successfully',
            profile_photo: photoUrl,
            user: updated.rows[0]
        });
    } catch (err) {
        console.error('Error uploading profile photo:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getMyProfile = async (req, res) => {
    const userId = req.user.id;

    try {
        const userResult = await pool.query(
            `SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE id = $1`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        const user = userResult.rows[0];
        let hasResume = false;

        if (user.role === 'candidate') {
            const [mongoResume, mongoBuilderResume, appResumeRes] = await Promise.all([
                Resume.findOne({ candidateId: userId.toString() }).select('_id').lean(),
                ResumeBuilderData.findOne({ userId: userId.toString() }).select('_id').lean(),
                pool.query('SELECT id FROM applications WHERE candidate_id = $1 AND resume_url IS NOT NULL LIMIT 1', [userId])
            ]);
            hasResume = Boolean(mongoResume || mongoBuilderResume || appResumeRes.rows.length > 0);
        } else {
            hasResume = Boolean(user.company_name && user.company_name.trim());
        }

        res.json({
            ...user,
            hasResume
        });
    } catch (err) {
        console.error('Error fetching profile:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const updateProfile = async (req, res) => {
    const userId = req.user.id;
    const {
        name,
        phone,
        bio,
        location,
        linkedin,
        company_name,
        company_website,
        email_notifications
    } = req.body;

    try {
        const currentRes = await pool.query(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE id = $1`, [userId]);
        if (currentRes.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        const current = currentRes.rows[0];

        const nextName = name !== undefined ? name.trim() : current.name;
        if (!nextName) {
            return res.status(400).json({ message: 'Name cannot be empty' });
        }

        const updated = await pool.query(
            `UPDATE users
             SET name = $1,
                 phone = $2,
                 bio = $3,
                 location = $4,
                 linkedin = $5,
                 company_name = $6,
                 company_website = $7,
                 email_notifications = $8
             WHERE id = $9
             RETURNING ${USER_PROFILE_COLUMNS}`,
            [
                nextName,
                phone !== undefined ? phone.trim() : current.phone,
                bio !== undefined ? bio.trim() : current.bio,
                location !== undefined ? location.trim() : current.location,
                linkedin !== undefined ? linkedin.trim() : current.linkedin,
                company_name !== undefined ? company_name.trim() : current.company_name,
                company_website !== undefined ? company_website.trim() : current.company_website,
                email_notifications !== undefined ? Boolean(email_notifications) : current.email_notifications,
                userId
            ]
        );

        res.json({
            message: 'Profile updated successfully',
            user: updated.rows[0]
        });
    } catch (err) {
        console.error('Error updating profile:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const changePassword = async (req, res) => {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: 'Current and new passwords are required' });
    }
    if (newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    try {
        const userRes = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
        if (userRes.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
        if (!isMatch) {
            return res.status(400).json({ message: 'Current password is incorrect' });
        }

        const salt = await bcrypt.genSalt(10);
        const newHash = await bcrypt.hash(newPassword, salt);
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);

        res.json({ message: 'Password updated successfully' });
    } catch (err) {
        console.error('Error changing password:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const deleteAccount = async (req, res) => {
    const userId = req.user.id;

    try {
        const existing = await pool.query('SELECT profile_photo FROM users WHERE id = $1', [userId]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        deleteOldProfilePhoto(existing.rows[0].profile_photo);

        await pool.query('DELETE FROM users WHERE id = $1', [userId]);

        await Promise.all([
            Resume.deleteMany({ candidateId: userId.toString() }),
            ResumeBuilderData.deleteMany({ userId: userId.toString() }),
            InterviewSession.deleteMany({ userId: userId.toString() }),
            Notification.deleteMany({ userId: userId.toString() })
        ]);

        res.json({ message: 'Account deleted successfully' });
    } catch (err) {
        console.error('Error deleting account:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const recordProfileView = async (req, res) => {
    const targetUserId = parseInt(req.params.userId, 10);
    if (!targetUserId || targetUserId === req.user.id) {
        return res.json({ incremented: false });
    }

    try {
        await pool.query(
            'UPDATE users SET profile_views = COALESCE(profile_views, 0) + 1 WHERE id = $1',
            [targetUserId]
        );
        res.json({ incremented: true });
    } catch (err) {
        console.error('Error recording profile view:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getRecentActivity = async (req, res) => {
    const userId = req.user.id;
    const role = req.user.role;
    const activities = [];

    try {
        if (role === 'candidate') {
            const [appsRes, sessions, notifications] = await Promise.all([
                pool.query(
                    `SELECT a.id, a.status, a.ai_score, a.created_at, j.title AS job_title, r.company_name, r.name AS recruiter_name
                     FROM applications a
                     JOIN jobs j ON a.job_id = j.id
                     JOIN users r ON j.recruiter_id = r.id
                     WHERE a.candidate_id = $1
                     ORDER BY a.created_at DESC
                     LIMIT 10`,
                    [userId]
                ),
                InterviewSession.find({ userId: userId.toString() }).sort({ createdAt: -1 }).limit(8).lean(),
                Notification.find({ userId: userId.toString() }).sort({ createdAt: -1 }).limit(10).lean()
            ]);

            appsRes.rows.forEach((app) => {
                const companyLabel = app.company_name || app.recruiter_name || 'SmartHire Partner';
                activities.push({
                    id: `app-${app.id}`,
                    type: 'application',
                    icon: 'briefcase',
                    title: `You applied to ${app.job_title} at ${companyLabel}`,
                    timestamp: app.created_at
                });

                if (app.ai_score !== null && app.ai_score !== undefined) {
                    activities.push({
                        id: `ai-${app.id}`,
                        type: 'ai',
                        icon: 'sparkles',
                        title: `AI analyzed your resume for ${app.job_title} - Score: ${app.ai_score}/100`,
                        timestamp: app.created_at
                    });
                }
            });

            sessions.forEach((s) => {
                activities.push({
                    id: `interview-${s._id}`,
                    type: 'interview',
                    icon: 'interview',
                    title: `Completed AI Interview Practice for ${s.jobTitle} - Score: ${s.overallScore}/10`,
                    timestamp: s.createdAt
                });
            });

            notifications.forEach((n) => {
                if (n.type === 'status_updated' || n.type === 'interview_scheduled') {
                    const statusLabel = n.data?.status
                        ? n.data.status.charAt(0).toUpperCase() + n.data.status.slice(1)
                        : '';
                    activities.push({
                        id: `notif-${n._id}`,
                        type: 'status',
                        icon: n.type === 'interview_scheduled' ? 'calendar' : 'check',
                        title: n.type === 'status_updated' && statusLabel
                            ? `Status updated to ${statusLabel}${n.data?.jobTitle ? ` for ${n.data.jobTitle}` : ''}`
                            : n.message,
                        timestamp: n.createdAt
                    });
                }
            });
        } else {
            const [jobsRes, appsRes, notifications] = await Promise.all([
                pool.query(
                    'SELECT id, title, location, created_at FROM jobs WHERE recruiter_id = $1 ORDER BY created_at DESC LIMIT 8',
                    [userId]
                ),
                pool.query(
                    `SELECT a.id, a.status, a.ai_score, a.created_at, j.title AS job_title, c.name AS candidate_name
                     FROM applications a
                     JOIN jobs j ON a.job_id = j.id
                     JOIN users c ON a.candidate_id = c.id
                     WHERE j.recruiter_id = $1
                     ORDER BY a.created_at DESC
                     LIMIT 10`,
                    [userId]
                ),
                Notification.find({ userId: userId.toString() }).sort({ createdAt: -1 }).limit(10).lean()
            ]);

            jobsRes.rows.forEach((job) => {
                activities.push({
                    id: `job-${job.id}`,
                    type: 'job',
                    icon: 'briefcase',
                    title: `Published job opening: ${job.title}${job.location ? ` (${job.location})` : ''}`,
                    timestamp: job.created_at
                });
            });

            appsRes.rows.forEach((app) => {
                activities.push({
                    id: `app-${app.id}`,
                    type: 'application',
                    icon: 'users',
                    title: `${app.candidate_name} applied to ${app.job_title}`,
                    timestamp: app.created_at
                });
                if (app.ai_score !== null && app.ai_score !== undefined) {
                    activities.push({
                        id: `ai-${app.id}`,
                        type: 'ai',
                        icon: 'sparkles',
                        title: `AI scored ${app.candidate_name} (${app.job_title}) - ${app.ai_score}/100`,
                        timestamp: app.created_at
                    });
                }
            });

            notifications.forEach((n) => {
                if (n.type === 'interview_scheduled') {
                    activities.push({
                        id: `notif-${n._id}`,
                        type: 'status',
                        icon: 'calendar',
                        title: n.message,
                        timestamp: n.createdAt
                    });
                }
            });
        }

        // Also check AI results directly in case timestamps differ
        if (activities.length === 0) {
            const fallbackNotifs = await Notification.find({ userId: userId.toString() }).sort({ createdAt: -1 }).limit(8).lean();
            fallbackNotifs.forEach((n) => {
                activities.push({
                    id: `notif-${n._id}`,
                    type: 'status',
                    icon: 'bell',
                    title: n.message,
                    timestamp: n.createdAt
                });
            });
        }

        // Deduplicate by id and sort newest first
        const seen = new Set();
        const sorted = activities
            .filter((item) => {
                if (seen.has(item.id)) return false;
                seen.add(item.id);
                return true;
            })
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 12);

        res.json(sorted);
    } catch (err) {
        console.error('Error building activity feed:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    uploadPhoto,
    getMyProfile,
    updateProfile,
    changePassword,
    deleteAccount,
    recordProfileView,
    getRecentActivity
};
