const { Pool } = require('pg');
require('dotenv').config();

const pool = process.env.DATABASE_URL
    ? new Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: { rejectUnauthorized: false }
      })
    : new Pool({
          host: process.env.PG_HOST,
          port: process.env.PG_PORT,
          user: process.env.PG_USER,
          password: process.env.PG_PASSWORD,
          database: process.env.PG_DATABASE,
      });

pool.on('connect', () => {
    console.log('Connected to PostgreSQL successfully');
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle PostgreSQL client', err);
    process.exit(-1);
});

// To immediately test the connection and ensure schemas are created
pool.query('SELECT 1', async (err, res) => {
    if (err) {
        console.error('Error connecting to PostgreSQL', err);
    } else {
        console.log('PostgreSQL database ready');
        try {
            await pool.query(`
                ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_photo TEXT;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);
                ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS location VARCHAR(255);
                ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin VARCHAR(500);
                ALTER TABLE users ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);
                ALTER TABLE users ADD COLUMN IF NOT EXISTS company_website VARCHAR(500);
                ALTER TABLE users ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN DEFAULT TRUE;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_views INTEGER DEFAULT 0;
            `);
            await pool.query(`
                CREATE TABLE IF NOT EXISTS bookmarks (
                    id SERIAL PRIMARY KEY,
                    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                    job_id INTEGER REFERENCES jobs(id) ON DELETE CASCADE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(user_id, job_id)
                );
            `);
            await pool.query(`
                CREATE TABLE IF NOT EXISTS interview_slots (
                    id SERIAL PRIMARY KEY,
                    application_id INTEGER REFERENCES applications(id) ON DELETE CASCADE,
                    recruiter_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                    candidate_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                    time_slots TEXT[] NOT NULL,
                    confirmed_slot VARCHAR(255),
                    status VARCHAR(50) DEFAULT 'pending',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            `);
            console.log('PostgreSQL tables checked and verified successfully.');
        } catch (schemaErr) {
            console.error('Error creating additional PostgreSQL tables:', schemaErr);
        }
    }
});

module.exports = pool;

