import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icons';
import UserAvatar from './UserAvatar';

const Sidebar = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const isRecruiter = user?.role === 'recruiter';

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const closeMobile = () => setMobileOpen(false);

    return (
        <>
            {mobileOpen && (
                <div 
                    className="mobile-drawer-overlay" 
                    onClick={() => setMobileOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside className={`app-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
                {/* Brand Header */}
                <div className="sidebar-header">
                    <Link to="/" className="brand-badge" onClick={closeMobile}>
                        <Icon name="logo" size={26} />
                        {!collapsed && (
                            <>
                                <span className="brand-name">SmartHire</span>
                                <span className="role-tag-pill">
                                    {isRecruiter ? 'Recruiter' : 'Candidate'}
                                </span>
                            </>
                        )}
                    </Link>

                    <button
                        className="btn-icon"
                        onClick={() => setCollapsed(!collapsed)}
                        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                        aria-label="Toggle sidebar"
                        style={{ display: mobileOpen ? 'none' : 'inline-flex' }}
                    >
                        <Icon name="sidebar-toggle" size={16} />
                    </button>
                </div>

                {/* Navigation Links */}
                <nav className="sidebar-nav">
                    {!collapsed && (
                        <div className="sidebar-group-title">
                            {isRecruiter ? 'Hiring Workspace' : 'Career Portal'}
                        </div>
                    )}

                    {isRecruiter ? (
                        <>
                            <NavLink
                                to="/dashboard/recruiter"
                                end
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Overview"
                            >
                                <Icon name="overview" size={18} />
                                {!collapsed && <span>Overview</span>}
                            </NavLink>

                            <NavLink
                                to="/dashboard/recruiter?tab=jobs"
                                className={({ isActive }) => (isActive && window.location.search.includes('tab=jobs')) ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Job Openings"
                            >
                                <Icon name="jobs" size={18} />
                                {!collapsed && <span>Job Postings</span>}
                            </NavLink>

                            <NavLink
                                to="/dashboard/recruiter?tab=candidates"
                                className={({ isActive }) => (isActive && window.location.search.includes('tab=candidates')) ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Candidates"
                            >
                                <Icon name="users" size={18} />
                                {!collapsed && <span>Candidates</span>}
                            </NavLink>

                            <NavLink
                                to="/dashboard/recruiter?tab=pipeline"
                                className={({ isActive }) => (isActive && window.location.search.includes('tab=pipeline')) ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Hiring Pipeline"
                            >
                                <Icon name="kanban" size={18} />
                                {!collapsed && <span>Pipeline</span>}
                            </NavLink>

                            <NavLink
                                to="/dashboard/recruiter?tab=analytics"
                                className={({ isActive }) => (isActive && window.location.search.includes('tab=analytics')) ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Hiring Analytics"
                            >
                                <Icon name="analytics" size={18} />
                                {!collapsed && <span>Analytics</span>}
                            </NavLink>

                            <NavLink
                                to="/jobs"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Public Job Board"
                            >
                                <Icon name="search" size={18} />
                                {!collapsed && <span>Public Board</span>}
                            </NavLink>

                            <NavLink
                                to="/profile"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="My Profile"
                            >
                                <Icon name="user" size={18} />
                                {!collapsed && <span>My Profile</span>}
                            </NavLink>
                        </>
                    ) : (
                        <>
                            <NavLink
                                to="/dashboard/candidate"
                                end
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Overview"
                            >
                                <Icon name="overview" size={18} />
                                {!collapsed && <span>Overview</span>}
                            </NavLink>

                            <NavLink
                                to="/jobs"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Find Jobs"
                            >
                                <Icon name="search" size={18} />
                                {!collapsed && <span>Find Jobs</span>}
                            </NavLink>

                            <NavLink
                                to="/dashboard/candidate?tab=applications"
                                className={({ isActive }) => (isActive && window.location.search.includes('tab=applications')) ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="My Applications"
                            >
                                <Icon name="applications" size={18} />
                                {!collapsed && <span>My Applications</span>}
                            </NavLink>

                            <NavLink
                                to="/resume-builder"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="AI Resume Builder"
                            >
                                <Icon name="sparkles" size={18} />
                                {!collapsed && <span>AI Resume Builder</span>}
                            </NavLink>

                            <NavLink
                                to="/interview-simulator"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="AI Interview Practice"
                            >
                                <Icon name="interview" size={18} />
                                {!collapsed && <span>AI Interview Simulator</span>}
                            </NavLink>

                            <NavLink
                                to="/saved-jobs"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="Saved Jobs"
                            >
                                <Icon name="bookmark" size={18} />
                                {!collapsed && <span>Saved Jobs</span>}
                            </NavLink>

                            <NavLink
                                to="/profile"
                                className={({ isActive }) => isActive ? "sidebar-link active" : "sidebar-link"}
                                onClick={closeMobile}
                                title="My Profile"
                            >
                                <Icon name="user" size={18} />
                                {!collapsed && <span>My Profile</span>}
                            </NavLink>
                        </>
                    )}
                </nav>

                {/* Footer User Profile */}
                <div className="sidebar-footer">
                    <Link to="/profile" className="user-tile" onClick={closeMobile} title={`View Profile (${user?.email})`}>
                        <UserAvatar src={user?.profile_photo} name={user?.name} size={34} ring={true} />
                        {!collapsed && (
                            <div className="user-details">
                                <span className="user-name">{user?.name || 'User'}</span>
                                <span className="user-role-text">{user?.role}</span>
                            </div>
                        )}
                    </Link>
                    <button
                        className="btn-icon"
                        onClick={handleLogout}
                        title="Sign Out"
                        aria-label="Sign Out"
                    >
                        <Icon name="logout" size={16} />
                    </button>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
