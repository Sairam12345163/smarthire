import React, { useEffect } from 'react';
import { useNotifications } from '../context/NotificationContext';
import './Toast.css';

const Toast = () => {
    const { toast, clearToast } = useNotifications();

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => {
                clearToast();
            }, 5000);
            return () => clearTimeout(timer);
        }
    }, [toast, clearToast]);

    if (!toast) return null;

    const getIcon = (type) => {
        switch (type) {
            case 'application_received': return '📥';
            case 'status_updated': return '🔔';
            case 'ai_analysis_ready': return '🤖';
            case 'interview_scheduled': return '📅';
            default: return '💬';
        }
    };

    return (
        <div className="toast-container animate-slide-in-right" onClick={clearToast}>
            <div className="toast-icon">{getIcon(toast.type)}</div>
            <div className="toast-content">
                <div className="toast-title">Notification</div>
                <div className="toast-message">{toast.message}</div>
            </div>
            <button className="toast-close" onClick={(e) => {
                e.stopPropagation();
                clearToast();
            }}>&times;</button>
        </div>
    );
};

export default Toast;
