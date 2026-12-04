import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import Icon from '../components/Icons';
import UserAvatar from '../components/UserAvatar';
import AvatarCropModal, { validatePhotoFile } from '../components/AvatarCropModal';
import AnimatedCounter from '../components/AnimatedCounter';
import ActivityFeed from '../components/ActivityFeed';
import './Dashboard.css';
import './CandidateProfile.css';

const TimelineStep = ({ label, isCompleted, isActive, isRejected }) => {
    let indicatorClass = 'step-indicator';
    if (isCompleted) indicatorClass += ' completed';
    if (isActive) indicatorClass += ' active';
    if (isRejected) indicatorClass += ' rejected';

    let stepClass = 'timeline-step';
    if (isCompleted) stepClass += ' completed';
    if (isActive) stepClass += ' active';
    if (isRejected) stepClass += ' rejected';

    return (
        <div className={stepClass}>
            <div className={indicatorClass}>
                {isCompleted && !isRejected && <Icon name="check" size={12} color="#FFFFFF" />}
                {isRejected && <Icon name="x" size={12} color="#FFFFFF" />}
            </div>
            <span className="step-label">{label}</span>
        </div>
    );
};

const ApplicationCard = ({ app }) => {
    const statusMap = {
        'applied': 1,
        'reviewed': 2,
        'interview': 3,
        'accepted': 4
    };

    const isRejected = app.status === 'rejected';
    const currentStep = isRejected ? -1 : (statusMap[app.status] || 1);

    const getBadgeStyle = (status) => {
        switch (status) {
            case 'applied': return { color: 'sky', label: 'Applied' };
            case 'reviewed': return { color: 'amber', label: 'Under Review' };
            case 'interview': return { color: 'indigo', label: 'Interview Scheduled' };
            case 'accepted': return { color: 'emerald', label: 'Accepted / Offer' };
            case 'rejected': return { color: 'coral', label: 'Archived' };
            default: return { color: 'slate', label: status };
        }
    };

    const badge = getBadgeStyle(app.status);
    const companyInitial = app.company 
        ? app.company.charAt(0).toUpperCase() 
        : (app.job_title ? app.job_title.charAt(0).toUpperCase() : 'S');

    return (
        <div className="timeline-card">
            <div className="timeline-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div className="company-logo-gradient">
                        {companyInitial}
                    </div>
                    <div>
                        <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>
                            {app.job_title}
                        </h4>
                        <div style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
                            {app.company || 'SmartHire Tech'} &bull; Submitted on {new Date(app.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                    </div>
                </div>

                <span className={`badge badge-${badge.color}`} style={{ padding: '4px 10px', fontSize: '0.78rem' }}>
                    {badge.label}
                </span>
            </div>

            {/* Stepper progress */}
            <div className="timeline-track">
                {!isRejected ? (
                    <>
                        <TimelineStep label="Applied" isCompleted={currentStep >= 1} isActive={currentStep === 1} />
                        <TimelineStep label="Under Review" isCompleted={currentStep >= 2} isActive={currentStep === 2} />
                        <TimelineStep label="Interview" isCompleted={currentStep >= 3} isActive={currentStep === 3} />
                        <TimelineStep label="Offer" isCompleted={currentStep >= 4} isActive={currentStep === 4} />
                    </>
                ) : (
                    <>
                        <TimelineStep label="Applied" isCompleted={true} />
                        <TimelineStep label="Reviewed" isCompleted={true} />
                        <TimelineStep label="Declined" isRejected={true} isActive={true} />
                    </>
                )}
            </div>
        </div>
    );
};

const CandidateProfile = () => {
    const navigate = useNavigate();
    const [applications, setApplications] = useState([]);
    const [activities, setActivities] = useState([]);
    const [profileStats, setProfileStats] = useState({ profile_views: 0 });
    const [loading, setLoading] = useState(true);
    const [activityLoading, setActivityLoading] = useState(true);
    const [cropFile, setCropFile] = useState(null);
    const fileInputRef = useRef(null);
    const { user, updateUser } = useAuth();
    const { showToast } = useNotifications();

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const [appsRes, profileRes, activityRes] = await Promise.allSettled([
                    api.get('/api/applications/mine'),
                    api.get('/api/profile/me'),
                    api.get('/api/profile/activity')
                ]);

                if (appsRes.status === 'fulfilled') {
                    setApplications(appsRes.value.data || []);
                }
                if (profileRes.status === 'fulfilled' && profileRes.value.data) {
                    setProfileStats(profileRes.value.data);
                    updateUser(profileRes.value.data);
                }
                if (activityRes.status === 'fulfilled') {
                    setActivities(activityRes.value.data || []);
                }
            } catch (err) {
                console.error('Failed to load candidate dashboard', err);
            } finally {
                setLoading(false);
                setActivityLoading(false);
            }
        };
        fetchDashboard();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleAvatarSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const err = validatePhotoFile(file);
        if (err) {
            showToast(err, 'status_updated');
            return;
        }
        setCropFile(file);
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0', gap: '16px' }}>
                <div className="spinner" style={{ width: '32px', height: '32px', borderColor: 'var(--border-strong)', borderTopColor: 'var(--primary)' }} />
                <p style={{ color: 'var(--text-muted)' }}>Loading Career Dashboard...</p>
            </div>
        );
    }

    const total = applications.length;
    const interviews = applications.filter(a => a.status === 'interview').length;
    const reviewed = applications.filter(a => a.status === 'reviewed').length;
    const profileViews = profileStats?.profile_views || 0;

    return (
        <div className="dashboard-container">
            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelect}
                style={{ display: 'none' }}
            />

            {/* Candidate Welcome Banner */}
            <div className="candidate-welcome-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                    <UserAvatar
                        src={user?.profile_photo}
                        name={user?.name}
                        size={68}
                        ring={true}
                        editable={true}
                        onClick={() => {
                            if (fileInputRef.current) {
                                fileInputRef.current.value = '';
                                fileInputRef.current.click();
                            }
                        }}
                    />
                    <div>
                        <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
                            Welcome back, {user?.name}!
                        </h1>
                        <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', maxWidth: '520px' }}>
                            Track your job applications, practice technical questions with the AI simulator, and optimize your resume for applicant tracking systems.
                        </p>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                        className="btn btn-secondary"
                        onClick={() => navigate('/profile')}
                    >
                        <Icon name="user" size={16} />
                        <span>View Profile</span>
                    </button>
                    <button 
                        className="btn btn-secondary"
                        onClick={() => navigate('/interview-simulator')}
                    >
                        <Icon name="interview" size={16} />
                        <span>Practice Interview</span>
                    </button>
                    <button 
                        className="btn btn-primary" 
                        onClick={() => navigate('/resume-builder')}
                    >
                        <Icon name="sparkles" size={16} />
                        <span>AI Resume Studio</span>
                    </button>
                </div>
            </div>

            {/* Metrics Row with Animated Count-Up */}
            <div className="cand-stats-grid">
                <div className="cand-stat-card">
                    <div className="cand-stat-icon" style={{ background: 'var(--primary-subtle)', color: 'var(--primary)' }}>
                        <Icon name="file-text" size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            <AnimatedCounter value={total} />
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total Applications</div>
                    </div>
                </div>

                <div className="cand-stat-card">
                    <div className="cand-stat-icon" style={{ background: 'var(--info-subtle)', color: 'var(--info)' }}>
                        <Icon name="calendar" size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            <AnimatedCounter value={interviews} />
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Interviews</div>
                    </div>
                </div>

                <div className="cand-stat-card">
                    <div className="cand-stat-icon" style={{ background: 'var(--warning-subtle)', color: 'var(--warning)' }}>
                        <Icon name="clock" size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            <AnimatedCounter value={reviewed} />
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>In Review</div>
                    </div>
                </div>

                <div className="cand-stat-card">
                    <div className="cand-stat-icon" style={{ background: 'var(--success-subtle)', color: 'var(--success)' }}>
                        <Icon name="eye" size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            <AnimatedCounter value={profileViews} />
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Profile Views</div>
                    </div>
                </div>
            </div>

            {/* Applications + Activity Feed Layout */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(300px, 1fr)', gap: '20px', alignItems: 'start' }} className="cand-main-split">
                {/* Applications List */}
                <div className="card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', gap: '12px', flexWrap: 'wrap' }}>
                        <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                Active Application Pipeline
                            </h3>
                            <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
                                Real-time status updates from recruiters and hiring teams
                            </p>
                        </div>
                        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/jobs')}>
                            <Icon name="search" size={14} />
                            <span>Browse More Jobs</span>
                        </button>
                    </div>

                    {applications.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
                            <Icon name="briefcase" size={40} color="var(--text-muted)" style={{ opacity: 0.4, marginBottom: '12px' }} />
                            <h4 style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>No applications submitted yet</h4>
                            <p style={{ fontSize: '0.85rem', maxWidth: '380px', margin: '0 auto 16px' }}>
                                Find open positions aligned with your skills and submit your application with a tailored resume.
                            </p>
                            <button className="btn btn-primary" onClick={() => navigate('/jobs')}>
                                Explore Available Openings
                            </button>
                        </div>
                    ) : (
                        applications.map(app => (
                            <ApplicationCard key={app.id} app={app} />
                        ))
                    )}
                </div>

                {/* Recent Activity Feed */}
                <ActivityFeed activities={activities} loading={activityLoading} />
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
        </div>
    );
};

export default CandidateProfile;
