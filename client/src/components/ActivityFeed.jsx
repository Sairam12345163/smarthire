import React from 'react';
import Icon from './Icons';
import './ActivityFeed.css';

export const formatTimeAgo = (dateInput) => {
    if (!dateInput) return '';
    const date = new Date(dateInput);
    const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

    if (diffSeconds < 60) return 'Just now';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;

    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const getActivityTheme = (type) => {
    switch (type) {
        case 'application':
            return { bg: 'var(--primary-subtle)', color: 'var(--primary)', icon: 'briefcase' };
        case 'ai':
            return { bg: 'rgba(168, 85, 247, 0.14)', color: '#C084FC', icon: 'sparkles' };
        case 'interview':
            return { bg: 'var(--info-subtle)', color: 'var(--info)', icon: 'interview' };
        case 'status':
            return { bg: 'var(--success-subtle)', color: 'var(--success)', icon: 'check' };
        case 'job':
            return { bg: 'var(--warning-subtle)', color: 'var(--warning)', icon: 'briefcase' };
        default:
            return { bg: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)', icon: 'activity' };
    }
};

const ActivityFeed = ({ activities = [], loading = false }) => {
    return (
        <div className="card activity-feed-card">
            <div className="activity-feed-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div className="activity-header-badge">
                        <Icon name="activity" size={16} color="var(--primary)" />
                    </div>
                    <div>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            Recent Activity
                        </h3>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            Latest updates across your applications and AI evaluations
                        </p>
                    </div>
                </div>
            </div>

            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="skeleton" style={{ height: '52px', width: '100%' }} />
                    ))}
                </div>
            ) : activities.length === 0 ? (
                <div className="activity-empty">
                    <Icon name="clock" size={28} color="var(--text-muted)" style={{ opacity: 0.45 }} />
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                        No recent activity yet. Actions you take on SmartHire will appear here.
                    </p>
                </div>
            ) : (
                <div className="activity-feed-list">
                    {activities.map((item) => {
                        const theme = getActivityTheme(item.type);
                        return (
                            <div key={item.id} className="activity-feed-item">
                                <div
                                    className="activity-item-icon"
                                    style={{ background: theme.bg, color: theme.color }}
                                >
                                    <Icon name={item.icon || theme.icon} size={16} />
                                </div>
                                <div className="activity-item-body">
                                    <p className="activity-item-title">{item.title}</p>
                                    <span className="activity-item-time">
                                        <Icon name="clock" size={12} />
                                        {formatTimeAgo(item.timestamp)}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ActivityFeed;
