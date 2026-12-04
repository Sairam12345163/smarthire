const express = require('express');
const cors = require('cors');
const http = require('http');
const path = require('path');
require('dotenv').config();

const connectMongo = require('./config/db.mongo');
const pool = require('./config/db.sql');
const { initSocket, connectedUsers } = require('./config/socket');

const app = express();
const server = http.createServer(app);

// Connect to MongoDB
connectMongo();

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// Initialize Socket.io
const io = initSocket(server, CLIENT_URL);
app.set('io', io);
app.set('connectedUsers', connectedUsers);

// Middleware
app.use(cors({
    origin: CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploads as static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/profile', require('./routes/profile.routes'));
app.use('/api/jobs', require('./routes/job.routes'));
app.use('/api/applications', require('./routes/application.routes'));
app.use('/api/ai', require('./routes/ai.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));
app.use('/api/resume', require('./routes/resume.routes'));
app.use('/api/matcher', require('./routes/matcher.routes'));
app.use('/api/interview', require('./routes/interview.routes'));
app.use('/api/bookmarks', require('./routes/bookmark.routes'));
app.use('/api/schedule', require('./routes/schedule.routes'));


app.get('/', (req, res) => {
    res.json({ message: "SmartHire API running" });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

