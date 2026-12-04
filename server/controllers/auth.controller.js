const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db.sql');
require('dotenv').config();

const register = async (req, res) => {
    const { name, email, password, role } = req.body;

    try {
        // Check if user exists
        const userCheck = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (userCheck.rows.length > 0) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Role validation
        const validRoles = ['recruiter', 'candidate'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ message: 'Invalid role' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);

        // Insert user
        const newUser = await pool.query(
            'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role, profile_photo, phone, bio, location, linkedin, company_name, company_website, created_at',
            [name, email, password_hash, role]
        );

        // Create JWT
        const jwtPayload = {
            id: newUser.rows[0].id,
            name: newUser.rows[0].name,
            email: newUser.rows[0].email,
            role: newUser.rows[0].role
        };

        const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, { expiresIn: '7d' });

        res.status(201).json({ token, user: newUser.rows[0] });
    } catch (err) {
        console.error('Error in register:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        // Check user
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const user = result.rows[0];

        // Compare password
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Create JWT
        const jwtPayload = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        };

        const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, { expiresIn: '7d' });

        const safeUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            profile_photo: user.profile_photo || null,
            phone: user.phone || null,
            bio: user.bio || null,
            location: user.location || null,
            linkedin: user.linkedin || null,
            company_name: user.company_name || null,
            company_website: user.company_website || null
        };

        res.json({ token, user: safeUser });
    } catch (err) {
        console.error('Error in login:', err);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    register,
    login
};
