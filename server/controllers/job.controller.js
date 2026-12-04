const pool = require('../config/db.sql');

const getAllJobs = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM jobs ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching jobs:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getJobById = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('SELECT * FROM jobs WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error fetching job by ID:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const createJob = async (req, res) => {
    const { title, description, required_skills, location } = req.body;
    const recruiter_id = req.user.id; // Extracted from authMiddleware

    const skillsArray = typeof required_skills === 'string'
        ? required_skills.split(',').map(s => s.trim()).filter(s => s !== '')
        : required_skills;

    try {
        const result = await pool.query(
            'INSERT INTO jobs (title, description, required_skills, location, recruiter_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [title, description, skillsArray, location, recruiter_id]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Error creating job:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const updateJob = async (req, res) => {
    const { id } = req.params;
    const { title, description, required_skills, location } = req.body;
    const recruiter_id = req.user.id;

    const skillsArray = typeof required_skills === 'string'
        ? required_skills.split(',').map(s => s.trim()).filter(s => s !== '')
        : required_skills;

    try {
        // Check if job exists and belongs to recruiter
        const jobCheck = await pool.query('SELECT * FROM jobs WHERE id = $1', [id]);
        if (jobCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }
        if (jobCheck.rows[0].recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to update this job' });
        }

        const result = await pool.query(
            'UPDATE jobs SET title = $1, description = $2, required_skills = $3, location = $4 WHERE id = $5 RETURNING *',
            [title, description, skillsArray, location, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error updating job:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const deleteJob = async (req, res) => {
    const { id } = req.params;
    const recruiter_id = req.user.id;

    try {
        // Check if job exists and belongs to recruiter
        const jobCheck = await pool.query('SELECT * FROM jobs WHERE id = $1', [id]);
        if (jobCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Job not found' });
        }
        if (jobCheck.rows[0].recruiter_id !== recruiter_id) {
            return res.status(403).json({ message: 'Not authorized to delete this job' });
        }

        await pool.query('DELETE FROM jobs WHERE id = $1', [id]);
        res.json({ message: 'Job deleted successfully' });
    } catch (err) {
        console.error('Error deleting job:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    getAllJobs,
    getJobById,
    createJob,
    updateJob,
    deleteJob
};
