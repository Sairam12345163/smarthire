import React, { useState, useRef, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import Icon from './Icons';
import UserAvatar from './UserAvatar';
import AvatarCropModal, { validatePhotoFile } from './AvatarCropModal';

const TopBar = ({ setMobileOpen }) => {
    const { user, updateUser, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { notifications, unreadCount, markAsRead, markAllAsRead, showToast } = useNotifications();
    const location = useLocation();
    const navigate = useNavigate();

    const [notifOpen, setNotifOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [cropFile, setCropFile] = useState(null);

    const notifRef = useRef(null);
    const profileRef = useRef(null);
    const fileInputRef = useRef(null);

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (notifRef.current && !notifRef.current.contains(e.target)) {
                setNotifOpen(false);
            }
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setProfileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const getBreadcrumbs = () => {
        const path = location.pathname;
        const search = location.search;

        if (path.includes('/dashboard/recruiter')) {
            if (search.includes('tab=jobs')) return { section: 'Recruiter', current: 'Job Postings' };
            if (search.includes('tab=candidates')) return { section: 'Recruiter', current: 'Candidate Evaluation' };
            if (search.includes('tab=pipeline')) return { section: 'Recruiter', current: 'Hiring Pipeline' };
            if (search.includes('tab=analytics')) return { section: 'Recruiter', current: 'Analytics & Insights' };
            return { section: 'Recruiter', current: 'Hiring Overview' };
        }
        if (path.includes('/dashboard/candidate')) {
            if (search.includes('tab=applications')) return { section: 'Candidate', current: 'My Applications' };
            return { section: 'Candidate', current: 'Overview' };
        }
        if (path === '/jobs') return { section: 'Explore', current: 'Job Opportunities' };
        if (path.startsWith('/jobs/')) return { section: 'Jobs', current: 'Position Details' };
        if (path === '/resume-builder') return { section: 'AI Tools', current: 'Resume Studio' };
        if (path === '/interview-simulator') return { section: 'AI Tools', current: 'Interview Simulator' };
        if (path === '/saved-jobs') return { section: 'Candidate', current: 'Saved Jobs' };
        if (path === '/profile') return { section: 'Account', current: 'My Profile' };

        return { section: 'SmartHire', current: 'Platform' };
    };

    const breadcrumbs = getBreadcrumbs();

    const handleAvatarClick = (e) => {
        e.stopPropagation();
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
            fileInputRef.current.click();
        }
    };

    const handleFileSelected = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const err = validatePhotoFile(file);
        if (err) {
            showToast(err, 'status_updated');
            return;
        }
        setProfileOpen(false);
        setCropFile(file);
    };

    const handlePhotoSaved = (data) => {
        updateUser(data.user || { profile_photo: data.profile_photo });
        showToast('Profile photo updated!', 'status_updated');
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <header className="app-topbar">
            {/* Left: Mobile Toggle & Breadcrumbs */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <button
                    className="btn-icon mobile-menu-btn"
                    onClick={() => setMobileOpen(prev => !prev)}
                    title="Open menu"
                    aria-label="Open navigation menu"
                    style={{ display: 'none' }}
                >
                    <Icon name="logo" size={18} />
                </button>

                <nav className="breadcrumbs" aria-label="Breadcrumb">
                    <span className="section-name">{breadcrumbs.section}</span>
                    <span style={{ color: 'var(--border-strong)' }}>/</span>
                    <span className="current">{breadcrumbs.current}</span>
                </nav>
            </div>

            {/* Right: Actions, Notifications, Theme, Profile */}
            <div className="topbar-actions">
                {/* Theme Toggle */}
                <button
                    className="btn-icon"
                    onClick={toggleTheme}
                    title={theme === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    aria-label="Toggle color theme"
                >
                    {theme === 'light' ? (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                        </svg>
                    ) : (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="5" />
                            <line x1="12" y1="1" x2="12" y2="3" />
                            <line x1="12" y1="21" x2="12" y2="23" />
                            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                            <line x1="1" y1="12" x2="3" y2="12" />
                            <line x1="21" y1="12" x2="23" y2="12" />
                            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                        </svg>
                    )}
                </button>

                {/* Notifications Dropdown */}
                {user && (
                    <div className="dropdown-container" ref={notifRef} style={{ position: 'relative' }}>
                        <button
                            className="btn-icon"
                            onClick={() => setNotifOpen(!notifOpen)}
                            title="Notifications"
                            aria-label="Notifications"
                            style={{ position: 'relative' }}
                        >
                            <Icon name="bell" size={17} />
                            {unreadCount > 0 && (
                                <span style={{
                                    position: 'absolute',
                                    top: '4px',
                                    right: '4px',
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    backgroundColor: 'var(--primary)',
                                    boxShadow: '0 0 8px var(--primary)'
                                }} />
                            )}
                        </button>

                        {notifOpen && (
                            <div className="dropdown-panel animate-scale-up" style={{
                                position: 'absolute',
                                right: 0,
                                top: '44px',
                                width: '340px',
                                backgroundColor: 'var(--bg-surface)',
                                border: '1px solid var(--border-default)',
                                borderRadius: 'var(--radius-lg)',
                                boxShadow: 'var(--shadow-xl)',
                                zIndex: 200,
                                overflow: 'hidden'
                            }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '12px 16px',
                                    borderBottom: '1px solid var(--border-subtle)',
                                    backgroundColor: 'var(--bg-surface-elevated)'
                                }}>
                                    <span style={{ fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                                        Notifications {unreadCount > 0 && `(${unreadCount})`}
                                    </span>
                                    {unreadCount > 0 && (
                                        <button
                                            onClick={markAllAsRead}
                                            style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '600' }}
                                        >
                                            Mark all read
                                        </button>
                                    )}
                                </div>

                                <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                                    {notifications.length === 0 ? (
                                        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                            No notifications right now.
                                        </div>
                                    ) : (
                                        notifications.map(n => (
                                            <div
                                                key={n._id}
                                                onClick={() => markAsRead(n._id)}
                                                style={{
                                                    padding: '12px 16px',
                                                    borderBottom: '1px solid var(--border-subtle)',
                                                    backgroundColor: n.read ? 'transparent' : 'var(--primary-subtle)',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    gap: '10px',
                                                    alignItems: 'flex-start',
                                                    transition: 'background var(--transition-fast)'
                                                }}
                                            >
                                                <div style={{ flex: 1 }}>
                                                    <p style={{
                                                        fontSize: '0.825rem',
                                                        color: n.read ? 'var(--text-secondary)' : 'var(--text-primary)',
                                                        marginBottom: '4px',
                                                        lineHeight: '1.4'
                                                    }}>
                                                        {n.message}
                                                    </p>
                                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                                        {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                                {!n.read && (
                                                    <span style={{
                                                        width: '7px',
                                                        height: '7px',
                                                        borderRadius: '50%',
                                                        backgroundColor: 'var(--primary)',
                                                        marginTop: '6px'
                                                    }} />
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Profile Menu Dropdown */}
                {user ? (
                    <div className="dropdown-container" ref={profileRef} style={{ position: 'relative' }}>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleFileSelected}
                            style={{ display: 'none' }}
                            aria-label="Upload profile photo"
                        />
                        <div
                            onClick={() => setProfileOpen(!profileOpen)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setProfileOpen(!profileOpen); }}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '3px 10px 3px 3px',
                                borderRadius: 'var(--radius-full)',
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-surface-elevated)',
                                cursor: 'pointer',
                                transition: 'border-color 150ms ease'
                            }}
                        >
                            <UserAvatar
                                src={user?.profile_photo}
                                name={user?.name}
                                size={30}
                                ring={true}
                                editable={true}
                                onClick={handleAvatarClick}
                                title="Click avatar to upload photo"
                            />
                            <span style={{ fontSize: '0.825rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                                {user?.name?.split(' ')[0]}
                            </span>
                            <Icon name="chevron-down" size={14} color="var(--text-muted)" />
                        </div>

                        {profileOpen && (
                            <div className="dropdown-panel animate-scale-up" style={{
                                position: 'absolute',
                                right: 0,
                                top: '44px',
                                width: '240px',
                                backgroundColor: 'var(--bg-surface)',
                                border: '1px solid var(--border-default)',
                                borderRadius: 'var(--radius-lg)',
                                boxShadow: 'var(--shadow-xl)',
                                zIndex: 200,
                                overflow: 'hidden',
                                padding: '6px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)' }}>
                                    <UserAvatar src={user?.profile_photo} name={user?.name} size={36} ring={true} />
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontWeight: '600', fontSize: '0.85rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {user?.name}
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {user?.email}
                                        </div>
                                    </div>
                                </div>

                                <div style={{ padding: '4px 0' }}>
                                    <Link
                                        to="/profile"
                                        className="sidebar-link"
                                        onClick={() => setProfileOpen(false)}
                                    >
                                        <Icon name="user" size={16} />
                                        <span>View Profile</span>
                                    </Link>

                                    <button
                                        type="button"
                                        className="sidebar-link"
                                        style={{ width: '100%' }}
                                        onClick={handleAvatarClick}
                                    >
                                        <Icon name="camera" size={16} />
                                        <span>Change Photo</span>
                                    </button>

                                    <Link
                                        to={user.role === 'recruiter' ? "/dashboard/recruiter" : "/dashboard/candidate"}
                                        className="sidebar-link"
                                        onClick={() => setProfileOpen(false)}
                                    >
                                        <Icon name="overview" size={16} />
                                        <span>Dashboard</span>
                                    </Link>

                                    {user.role === 'candidate' && (
                                        <Link
                                            to="/saved-jobs"
                                            className="sidebar-link"
                                            onClick={() => setProfileOpen(false)}
                                        >
                                            <Icon name="bookmark" size={16} />
                                            <span>Saved Jobs</span>
                                        </Link>
                                    )}

                                    <button
                                        onClick={handleLogout}
                                        className="sidebar-link"
                                        style={{ width: '100%', color: 'var(--error)' }}
                                    >
                                        <Icon name="logout" size={16} color="var(--error)" />
                                        <span>Sign Out</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <Link to="/login" className="btn btn-ghost btn-sm">Sign In</Link>
                        <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
                    </div>
                )}
            </div>

            {cropFile && (
                <AvatarCropModal
                    file={cropFile}
                    onClose={() => setCropFile(null)}
                    onSaved={handlePhotoSaved}
                />
            )}
        </header>
    );
};

export default TopBar;
