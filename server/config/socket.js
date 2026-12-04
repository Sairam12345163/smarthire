const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();

let io = null;
const userSockets = new Map(); // userId string -> set of socketIds

const connectedUsers = {};

const defaultOrigins = Array.from(
    new Set([
        ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL.trim().replace(/\/+$/, '')] : []),
        'http://localhost:3000',
        'https://smarthire-pearl.vercel.app'
    ])
);

const initSocket = (server, allowedOrigins = defaultOrigins) => {
    io = new Server(server, {
        cors: {
            origin: allowedOrigins,
            credentials: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
        }
    });

    io.use((socket, next) => {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        if (!token) {
            return next(new Error('Authentication error: No token provided'));
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = decoded;
            next();
        } catch (err) {
            return next(new Error('Authentication error: Invalid token'));
        }
    });

    io.on('connection', (socket) => {
        const userId = socket.user.id.toString();
        
        if (!userSockets.has(userId)) {
            userSockets.set(userId, new Set());
        }
        userSockets.get(userId).add(socket.id);
        connectedUsers[userId] = socket.id;
        
        console.log(`Socket connected: ${socket.id} for user ${userId} (${socket.user.role})`);

        socket.on('join', (joinUserId) => {
            const uIdStr = joinUserId.toString();
            if (!userSockets.has(uIdStr)) {
                userSockets.set(uIdStr, new Set());
            }
            userSockets.get(uIdStr).add(socket.id);
            connectedUsers[uIdStr] = socket.id;
            console.log(`User ${uIdStr} joined via join event`);
        });

        socket.on('disconnect', () => {
            console.log(`Socket disconnected: ${socket.id}`);
            const userSets = userSockets.get(userId);
            if (userSets) {
                userSets.delete(socket.id);
                if (userSets.size === 0) {
                    userSockets.delete(userId);
                }
            }
            // Remove from connectedUsers
            Object.keys(connectedUsers).forEach(key => {
                if (connectedUsers[key] === socket.id) {
                    delete connectedUsers[key];
                }
            });
        });
    });

    return io;
};

const sendNotification = (userId, notification) => {
    if (!io) {
        console.warn('Socket.io has not been initialized yet');
        return;
    }
    const targetUserId = userId.toString();
    const socketIds = userSockets.get(targetUserId);
    if (socketIds) {
        socketIds.forEach(socketId => {
            io.to(socketId).emit('notification', notification);
        });
        console.log(`Sent real-time notification to user ${targetUserId}`);
    } else {
        console.log(`User ${targetUserId} is offline, notification saved in DB but not delivered in real-time`);
    }
};

module.exports = {
    initSocket,
    sendNotification,
    connectedUsers
};

