import React, { createContext, useContext, useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api, { API_BASE_URL } from '../services/api';

const NotificationContext = createContext();

export const useNotifications = () => useContext(NotificationContext);

export const NotificationProvider = ({ children }) => {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const [toast, setToast] = useState(null);

    // Fetch initial notifications
    const fetchNotifications = async () => {
        try {
            const res = await api.get('/api/notifications');
            setNotifications(res.data);
        } catch (err) {
            console.error('Error fetching notifications:', err);
        }
    };

    useEffect(() => {
        if (!user) {
            setNotifications([]);
            return;
        }

        fetchNotifications();

        // Connect to Socket.io server
        const token = localStorage.getItem('token');
        const socket = io(API_BASE_URL, {
            auth: { token }
        });

        socket.on('connect', () => {
            console.log('Socket.io connected on client');
        });

        socket.on('notification', (notification) => {
            console.log('New notification received:', notification);
            // Append to list
            setNotifications(prev => [notification, ...prev]);
            // Show toast popup
            setToast({
                id: Date.now(),
                message: notification.message,
                type: notification.type
            });
        });

        socket.on('connect_error', (err) => {
            console.error('Socket connection error:', err.message);
        });

        return () => {
            socket.disconnect();
        };
    }, [user]);

    const markAsRead = async (id) => {
        try {
            await api.put(`/api/notifications/${id}/read`);
            setNotifications(prev => 
                prev.map(n => n._id === id ? { ...n, read: true } : n)
            );
        } catch (err) {
            console.error('Error marking notification as read:', err);
        }
    };

    const markAllAsRead = async () => {
        try {
            await api.put('/api/notifications/read-all');
            setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        } catch (err) {
            console.error('Error marking all notifications as read:', err);
        }
    };

    const unreadCount = notifications.filter(n => !n.read).length;

    const clearToast = () => setToast(null);
    const showToast = (message, type = 'status_updated') => {
        setToast({
            id: Date.now(),
            message,
            type
        });
    };

    return (
        <NotificationContext.Provider value={{
            notifications,
            unreadCount,
            markAsRead,
            markAllAsRead,
            toast,
            clearToast,
            showToast,
            refreshNotifications: fetchNotifications
        }}>
            {children}
        </NotificationContext.Provider>
    );
};
