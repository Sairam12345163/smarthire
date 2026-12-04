const pool = require('../config/db.sql');
const Notification = require('../models/mongo/Notification');
const { sendNotification } = require('../config/socket');

const proposeSlots = async (req, res) => {
    const { applicationId, slots } = req.body; // slots: Array of 3 strings
    const recruiterId = req.user.id;

    if (!slots || slots.length !== 3) {
        return res.status(400).json({ message: 'Must propose exactly 3 time slots' });
    }

    try {
        // Find application & candidate ID
        const appRes = await pool.query(
            'SELECT a.id, a.candidate_id, j.title as job_title, u.name as candidate_name FROM applications a JOIN jobs j ON a.job_id = j.id JOIN users u ON a.candidate_id = u.id WHERE a.id = $1',
            [applicationId]
        );

        if (appRes.rows.length === 0) {
            return res.status(404).json({ message: 'Application not found' });
        }

        const candidateId = appRes.rows[0].candidate_id;
        const jobTitle = appRes.rows[0].job_title;

        // Save proposed slots
        // Delete any existing proposed slot for this application
        await pool.query('DELETE FROM interview_slots WHERE application_id = $1', [applicationId]);

        const result = await pool.query(
            'INSERT INTO interview_slots (application_id, recruiter_id, candidate_id, time_slots, status) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [applicationId, recruiterId, candidateId, slots, 'proposed']
        );

        // Save and emit real-time notification to the candidate
        const msg = `Recruiter proposed interview time slots for your application for "${jobTitle}".`;
        const notification = new Notification({
            userId: candidateId.toString(),
            type: 'interview_scheduled',
            message: msg,
            data: { applicationId, slots }
        });
        await notification.save();
        sendNotification(candidateId, notification);

        res.status(201).json(result.rows[0]);

    } catch (err) {
        console.error('Error proposing slots:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const confirmSlot = async (req, res) => {
    const { slotId, selectedSlot } = req.body; // selectedSlot is the string time slot selected
    const candidateId = req.user.id;

    try {
        const slotCheck = await pool.query(
            'SELECT s.*, j.title as job_title, r.name as recruiter_name, c.name as candidate_name FROM interview_slots s JOIN applications a ON s.application_id = a.id JOIN jobs j ON a.job_id = j.id JOIN users r ON s.recruiter_id = r.id JOIN users c ON s.candidate_id = c.id WHERE s.id = $1 AND s.candidate_id = $2',
            [slotId, candidateId]
        );

        if (slotCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Interview request not found or not authorized' });
        }

        const slot = slotCheck.rows[0];

        // Update slot status and selection
        const result = await pool.query(
            'UPDATE interview_slots SET confirmed_slot = $1, status = $2 WHERE id = $3 RETURNING *',
            [selectedSlot, 'confirmed', slotId]
        );

        // Notify recruiter
        const msg = `Candidate ${slot.candidate_name} confirmed interview time slot: ${selectedSlot} for "${slot.job_title}".`;
        const notification = new Notification({
            userId: slot.recruiter_id.toString(),
            type: 'interview_scheduled',
            message: msg,
            data: { applicationId: slot.application_id, selectedSlot }
        });
        await notification.save();
        sendNotification(slot.recruiter_id, notification);

        res.json(result.rows[0]);

    } catch (err) {
        console.error('Error confirming slot:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getSlotsForUser = async (req, res) => {
    const userId = req.user.id;
    const { role } = req.user;

    try {
        let result;
        if (role === 'recruiter') {
            result = await pool.query(`
                SELECT s.*, j.title as job_title, u.name as candidate_name, u.email as candidate_email
                FROM interview_slots s
                JOIN applications a ON s.application_id = a.id
                JOIN jobs j ON a.job_id = j.id
                JOIN users u ON s.candidate_id = u.id
                WHERE s.recruiter_id = $1
                ORDER BY s.created_at DESC
            `, [userId]);
        } else {
            result = await pool.query(`
                SELECT s.*, j.title as job_title, u.name as recruiter_name, u.email as recruiter_email
                FROM interview_slots s
                JOIN applications a ON s.application_id = a.id
                JOIN jobs j ON a.job_id = j.id
                JOIN users u ON s.recruiter_id = u.id
                WHERE s.candidate_id = $1
                ORDER BY s.created_at DESC
            `, [userId]);
        }

        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching slots:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    proposeSlots,
    confirmSlot,
    getSlotsForUser
};
