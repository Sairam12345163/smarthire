const pool = require('../config/db.sql');

const toggleBookmark = async (req, res) => {
    const { jobId } = req.body;
    const userId = req.user.id;

    try {
        const check = await pool.query(
            'SELECT * FROM bookmarks WHERE user_id = $1 AND job_id = $2',
            [userId, jobId]
        );

        if (check.rows.length > 0) {
            // Remove bookmark
            await pool.query(
                'DELETE FROM bookmarks WHERE user_id = $1 AND job_id = $2',
                [userId, jobId]
            );
            return res.json({ bookmarked: false, message: 'Job removed from bookmarks' });
        } else {
            // Add bookmark
            await pool.query(
                'INSERT INTO bookmarks (user_id, job_id) VALUES ($1, $2)',
                [userId, jobId]
            );
            return res.json({ bookmarked: true, message: 'Job bookmarked successfully' });
        }
    } catch (err) {
        console.error('Error toggling bookmark:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getBookmarkedJobs = async (req, res) => {
    const userId = req.user.id;

    try {
        const result = await pool.query(`
            SELECT j.* 
            FROM bookmarks b
            JOIN jobs j ON b.job_id = j.id
            WHERE b.user_id = $1
            ORDER BY b.created_at DESC
        `, [userId]);

        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching bookmarked jobs:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getBookmarkStatuses = async (req, res) => {
    const userId = req.user.id;
    try {
        const result = await pool.query('SELECT job_id FROM bookmarks WHERE user_id = $1', [userId]);
        const ids = result.rows.map(row => row.job_id);
        res.json(ids);
    } catch (err) {
        console.error('Error fetching bookmark statuses:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    toggleBookmark,
    getBookmarkedJobs,
    getBookmarkStatuses
};
