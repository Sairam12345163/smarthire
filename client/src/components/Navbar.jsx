import React, { useState, useRef } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import Icon from './Icons';
import UserAvatar from './UserAvatar';
import AvatarCropModal, { validatePhotoFile } from './AvatarCropModal';
import './Navbar.css';

const Navbar = () => {
    const { user, updateUser, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { showToast } = useNotifications();
    const navigate = useNavigate();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [cropFile, setCropFile] = useState(null);
    const fileInputRef = useRef(null);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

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
        setCropFile(file);
    };

    return (
        <nav className="navbar">
            <div className="navbar-container container">
                {/* Brand */}
                <Link to="/" className="nav-brand" onClick={() => setMobileOpen(false)}>
                    <Icon name="logo" size={26} />
                    <span className="brand-text">SmartHire</span>
                    <span className="ai-badge">AI ATS</span>
                </Link>

                {/* Mobile Hamburger */}
                <button
                    className={`nav-hamburger ${mobileOpen ? 'open' : ''}`}
                    onClick={() => setMobileOpen(!mobileOpen)}
                    aria-label="Toggle navigation"
                >
                    <span></span>
                    <span></span>
                    <span></span>
                </button>

                {/* Nav Menu */}
                <div className={`nav-menu-wrapper ${mobileOpen ? 'open' : ''}`}>
                    <div className="nav-links">
                        <NavLink
                            to="/jobs"
                            className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
                            onClick={() => setMobileOpen(false)}
                        >
                            Find Jobs
                        </NavLink>

                        {user && user.role === 'recruiter' && (
                            <NavLink
                                to="/dashboard/recruiter"
                                className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
                                onClick={() => setMobileOpen(false)}
                            >
                                Recruiter Workspace
                            </NavLink>
                        )}

                        {user && user.role === 'candidate' && (
                            <>
                                <NavLink
                                    to="/resume-builder"
                                    className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
                                    onClick={() => setMobileOpen(false)}
                                >
                                    AI Resume Builder
                                </NavLink>
                                <NavLink
                                    to="/interview-simulator"
                                    className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
                                    onClick={() => setMobileOpen(false)}
                                >
                                    Interview Simulator
                                </NavLink>
                                <NavLink
                                    to="/dashboard/candidate"
                                    className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}
                                    onClick={() => setMobileOpen(false)}
                                >
                                    My Applications
                                </NavLink>
                            </>
                        )}
                    </div>

                    <div className="nav-actions">
                        <button
                            className="theme-toggle-btn"
                            onClick={toggleTheme}
                            title={theme === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}
                            aria-label="Toggle theme"
                        >
                            {theme === 'light' ? (
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                                </svg>
                            ) : (
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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

                        {user ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', position: 'relative' }}>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleFileSelected}
                                    style={{ display: 'none' }}
                                />
                                <div
                                    onClick={() => setDropdownOpen(!dropdownOpen)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                                >
                                    <UserAvatar
                                        src={user?.profile_photo}
                                        name={user?.name}
                                        size={32}
                                        ring={true}
                                        editable={true}
                                        onClick={handleAvatarClick}
                                    />
                                    <Icon name="chevron-down" size={14} color="var(--text-muted)" />
                                </div>
                                {dropdownOpen && (
                                    <div style={{
                                        position: 'absolute',
                                        right: 0,
                                        top: '42px',
                                        width: '200px',
                                        background: 'var(--bg-surface)',
                                        border: '1px solid var(--border-default)',
                                        borderRadius: 'var(--radius-lg)',
                                        padding: '6px',
                                        zIndex: 200
                                    }}>
                                        <Link to="/profile" className="sidebar-link" onClick={() => { setDropdownOpen(false); setMobileOpen(false); }}>
                                            <Icon name="user" size={16} />
                                            <span>View Profile</span>
                                        </Link>
                                        <Link
                                            to={user.role === 'recruiter' ? "/dashboard/recruiter" : "/dashboard/candidate"}
                                            className="sidebar-link"
                                            onClick={() => { setDropdownOpen(false); setMobileOpen(false); }}
                                        >
                                            <Icon name="overview" size={16} />
                                            <span>Dashboard</span>
                                        </Link>
                                        <button onClick={handleLogout} className="sidebar-link" style={{ width: '100%', color: 'var(--error)' }}>
                                            <Icon name="logout" size={16} color="var(--error)" />
                                            <span>Sign Out</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="nav-actions-auth">
                                <Link
                                    to="/login"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => setMobileOpen(false)}
                                >
                                    Sign In
                                </Link>
                                <Link
                                    to="/register"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => setMobileOpen(false)}
                                >
                                    Get Started
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {cropFile && (
                <AvatarCropModal
                    file={cropFile}
                    onClose={() => setCropFile(null)}
                    onSaved={(data) => {
                        updateUser(data.user || { profile_photo: data.profile_photo });
                        showToast('Profile photo updated!', 'status_updated');
                    }}
                />
            )}
        </nav>
    );
};

export default Navbar;
