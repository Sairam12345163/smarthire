import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import html2pdf from 'html2pdf.js';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    Legend
} from 'recharts';
import api, { API_BASE_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import Icon from '../components/Icons';
import UserAvatar from '../components/UserAvatar';
import AvatarCropModal, { validatePhotoFile } from '../components/AvatarCropModal';
import ResumePreview from '../components/ResumePreview';
import './ProfilePage.css';

const STATUS_META = {
    applied: { color: 'sky', label: 'Applied', chartColor: '#38BDF8' },
    reviewed: { color: 'amber', label: 'Under Review', chartColor: '#F59E0B' },
    interview: { color: 'indigo', label: 'Interview', chartColor: '#8B5CF6' },
    accepted: { color: 'emerald', label: 'Accepted', chartColor: '#10B981' },
    rejected: { color: 'coral', label: 'Rejected', chartColor: '#EF4444' }
};

const normalizeExternalUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `https://${url}`;
};

const ProfilePage = () => {
    const { user, updateUser, logout } = useAuth();
    const { showToast } = useNotifications();
    const navigate = useNavigate();

    const isRecruiter = user?.role === 'recruiter';

    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(isRecruiter ? 'jobs' : 'applications');

    // Photo Upload & Crop
    const photoInputRef = useRef(null);
    const [cropFile, setCropFile] = useState(null);

    // Edit Profile Mode
    const [isEditing, setIsEditing] = useState(false);
    const [savingProfile, setSavingProfile] = useState(false);
    const [editForm, setEditForm] = useState({
        name: '',
        phone: '',
        location: '',
        linkedin: '',
        bio: '',
        company_name: '',
        company_website: ''
    });
    const phoneInputRef = useRef(null);
    const locationInputRef = useRef(null);
    const linkedinInputRef = useRef(null);
    const bioInputRef = useRef(null);

    // Candidate Data
    const [applications, setApplications] = useState([]);
    const [selectedApp, setSelectedApp] = useState(null);
    const [resumeData, setResumeData] = useState(null);
    const [interviewHistory, setInterviewHistory] = useState([]);
    const resumePrintRef = useRef(null);

    // Recruiter Data
    const [myJobs, setMyJobs] = useState([]);
    const [jobApplications, setJobApplications] = useState([]);
    const [editingJob, setEditingJob] = useState(null);
    const [savingJob, setSavingJob] = useState(false);

    // Account Settings State
    const [companyForm, setCompanyForm] = useState({ company_name: '', company_website: '' });
    const [savingCompany, setSavingCompany] = useState(false);
    const [emailNotifications, setEmailNotifications] = useState(true);
    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });
    const [changingPassword, setChangingPassword] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deletingAccount, setDeletingAccount] = useState(false);

    const fetchAllProfileData = async () => {
        try {
            const profRes = await api.get('/api/profile/me');
            const prof = profRes.data;
            setProfile(prof);
            updateUser(prof);
            setEditForm({
                name: prof.name || '',
                phone: prof.phone || '',
                location: prof.location || '',
                linkedin: prof.linkedin || '',
                bio: prof.bio || '',
                company_name: prof.company_name || '',
                company_website: prof.company_website || ''
            });
            setCompanyForm({
                company_name: prof.company_name || '',
                company_website: prof.company_website || ''
            });
            setEmailNotifications(prof.email_notifications !== false);

            if (prof.role === 'candidate') {
                const [appsRes, resumeRes, historyRes] = await Promise.allSettled([
                    api.get('/api/applications/mine'),
                    api.get('/api/resume/mine'),
                    api.get('/api/interview/history')
                ]);

                if (appsRes.status === 'fulfilled') {
                    setApplications(appsRes.value.data || []);
                }
                if (resumeRes.status === 'fulfilled') {
                    setResumeData(resumeRes.value.data || null);
                }
                if (historyRes.status === 'fulfilled') {
                    setInterviewHistory(historyRes.value.data || []);
                }
            } else {
                const jobsRes = await api.get('/api/jobs');
                const recruiterJobs = (jobsRes.data || []).filter((j) => j.recruiter_id === prof.id);

                const appResults = await Promise.allSettled(
                    recruiterJobs.map((job) => api.get(`/api/applications/job/${job.id}`))
                );

                const collectedApps = [];
                const jobsWithCounts = recruiterJobs.map((job, idx) => {
                    const apps = appResults[idx].status === 'fulfilled' ? appResults[idx].value.data : [];
                    apps.forEach((a) => collectedApps.push({ ...a, job_title: job.title }));
                    return { ...job, applicantCount: apps.length, apps };
                });

                setMyJobs(jobsWithCounts);
                setJobApplications(collectedApps);
            }
        } catch (err) {
            console.error('Error loading profile page:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllProfileData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Profile Completion Calculation
    const completion = useMemo(() => {
        if (!profile) return { percent: 0, suggestions: [] };

        const hasPhoto = Boolean(profile.profile_photo);
        const hasPhone = Boolean(profile.phone && profile.phone.trim());
        const hasLocation = Boolean(profile.location && profile.location.trim());
        const hasBio = Boolean(profile.bio && profile.bio.trim());
        const hasLinkedin = Boolean(profile.linkedin && profile.linkedin.trim());
        const hasResumeOrCompany = isRecruiter
            ? Boolean((profile.company_name && profile.company_name.trim()) || profile.hasResume)
            : Boolean(profile.hasResume || resumeData || applications.some((a) => a.resume_url));

        const items = [
            {
                key: 'photo',
                done: hasPhoto,
                weight: 20,
                label: 'Add your profile photo',
                action: () => photoInputRef.current?.click()
            },
            {
                key: 'phone',
                done: hasPhone,
                weight: 15,
                label: 'Add your phone number',
                action: () => focusEditField(phoneInputRef)
            },
            {
                key: 'location',
                done: hasLocation,
                weight: 15,
                label: 'Add your location',
                action: () => focusEditField(locationInputRef)
            },
            {
                key: 'bio',
                done: hasBio,
                weight: 20,
                label: 'Write a short bio',
                action: () => focusEditField(bioInputRef)
            },
            {
                key: 'linkedin',
                done: hasLinkedin,
                weight: 15,
                label: 'Add your LinkedIn profile',
                action: () => focusEditField(linkedinInputRef)
            },
            {
                key: 'resume',
                done: hasResumeOrCompany,
                weight: 15,
                label: isRecruiter ? 'Add your company name' : 'Upload or build your resume',
                action: () => {
                    if (isRecruiter) {
                        setActiveTab('settings');
                    } else {
                        navigate('/resume-builder');
                    }
                }
            }
        ];

        const percent = items.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);
        const suggestions = items.filter((item) => !item.done);
        return { percent, suggestions };
    }, [profile, isRecruiter, resumeData, applications, navigate]);

    const focusEditField = (ref) => {
        setIsEditing(true);
        setTimeout(() => {
            ref.current?.focus();
        }, 60);
    };

    // Photo Handlers
    const handlePhotoFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const err = validatePhotoFile(file);
        if (err) {
            showToast(err, 'status_updated');
            return;
        }
        setCropFile(file);
    };

    const handlePhotoSaved = (data) => {
        const nextUser = data.user || { ...profile, profile_photo: data.profile_photo };
        setProfile((prev) => ({ ...prev, ...nextUser }));
        updateUser(nextUser);
        showToast('Profile photo updated!', 'status_updated');
    };

    // Profile Update Handler
    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            const res = await api.put('/api/profile/update', editForm);
            const updated = res.data.user;
            setProfile((prev) => ({ ...prev, ...updated }));
            updateUser(updated);
            setIsEditing(false);
            showToast('Profile updated successfully!', 'status_updated');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to update profile.', 'status_updated');
        } finally {
            setSavingProfile(false);
        }
    };

    // Resume PDF Download
    const handleDownloadResumePDF = async () => {
        if (!resumePrintRef.current) return;
        try {
            const filename = `${(resumeData?.personalInfo?.name || profile?.name || 'SmartHire').replace(/\s+/g, '_')}_Resume.pdf`;
            await html2pdf()
                .set({
                    margin: 0.35,
                    filename,
                    image: { type: 'jpeg', quality: 0.98 },
                    html2canvas: { scale: 2, useCORS: true },
                    jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
                })
                .from(resumePrintRef.current)
                .save();
        } catch (err) {
            console.error('html2pdf failed, falling back to print:', err);
            window.print();
        }
    };

    // Recruiter Job Edit & Delete
    const handleUpdateJob = async (e) => {
        e.preventDefault();
        if (!editingJob) return;
        setSavingJob(true);
        try {
            const res = await api.put(`/api/jobs/${editingJob.id}`, {
                title: editingJob.title,
                location: editingJob.location,
                description: editingJob.description,
                required_skills: editingJob.required_skills
            });
            setMyJobs((prev) =>
                prev.map((j) => (j.id === editingJob.id ? { ...j, ...res.data } : j))
            );
            setEditingJob(null);
            showToast('Job posting updated!', 'status_updated');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to update job.', 'status_updated');
        } finally {
            setSavingJob(false);
        }
    };

    const handleDeleteJob = async (jobId) => {
        if (!window.confirm('Are you sure you want to delete this job posting? All applications for it will also be removed.')) {
            return;
        }
        try {
            await api.delete(`/api/jobs/${jobId}`);
            setMyJobs((prev) => prev.filter((j) => j.id !== jobId));
            setJobApplications((prev) => prev.filter((a) => a.job_id !== jobId));
            showToast('Job deleted.', 'status_updated');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to delete job.', 'status_updated');
        }
    };

    // Account Settings Handlers
    const handleToggleNotifications = async (checked) => {
        setEmailNotifications(checked);
        try {
            const res = await api.put('/api/profile/update', { email_notifications: checked });
            setProfile((prev) => ({ ...prev, ...res.data.user }));
            showToast(`Email notifications ${checked ? 'enabled' : 'disabled'}.`, 'status_updated');
        } catch (err) {
            setEmailNotifications(!checked);
            showToast('Failed to update notification preferences.', 'status_updated');
        }
    };

    const handleSaveCompanyInfo = async (e) => {
        e.preventDefault();
        setSavingCompany(true);
        try {
            const res = await api.put('/api/profile/update', companyForm);
            setProfile((prev) => ({ ...prev, ...res.data.user }));
            updateUser(res.data.user);
            showToast('Company information saved!', 'status_updated');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to save company settings.', 'status_updated');
        } finally {
            setSavingCompany(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            showToast('New passwords do not match.', 'status_updated');
            return;
        }
        if (passwordForm.newPassword.length < 6) {
            showToast('New password must be at least 6 characters.', 'status_updated');
            return;
        }
        setChangingPassword(true);
        try {
            await api.put('/api/profile/password', {
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword
            });
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            showToast('Password updated successfully!', 'status_updated');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to change password.', 'status_updated');
        } finally {
            setChangingPassword(false);
        }
    };

    const handleDeleteAccount = async () => {
        setDeletingAccount(true);
        try {
            await api.delete('/api/profile/me');
            logout();
            navigate('/login');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to delete account.', 'status_updated');
            setDeletingAccount(false);
        }
    };

    // Recruiter Analytics Data
    const recruiterAnalytics = useMemo(() => {
        const appsPerJob = myJobs.map((job) => {
            const scored = (job.apps || []).filter((a) => typeof a.ai_score === 'number');
            const avgScore = scored.length > 0
                ? Math.round(scored.reduce((s, a) => s + a.ai_score, 0) / scored.length)
                : 0;
            return {
                name: job.title.length > 16 ? `${job.title.slice(0, 16)}…` : job.title,
                applications: job.applicantCount || 0,
                avgScore
            };
        });

        const statusCounts = {};
        jobApplications.forEach((a) => {
            statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
        });
        const statusPie = Object.keys(statusCounts).map((status) => ({
            name: STATUS_META[status]?.label || status,
            value: statusCounts[status],
            color: STATUS_META[status]?.chartColor || '#7065F0'
        }));

        return { appsPerJob, statusPie };
    }, [myJobs, jobApplications]);

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0', gap: '16px' }}>
                <div className="spinner" style={{ width: '34px', height: '34px', borderColor: 'var(--border-strong)', borderTopColor: 'var(--primary)' }} />
                <p style={{ color: 'var(--text-muted)' }}>Loading your profile...</p>
            </div>
        );
    }

    const displayUser = profile || user;

    return (
        <div className="profile-page-container">
            <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoFileChange}
                style={{ display: 'none' }}
            />

            {/* ── LEFT SIDE: PROFILE CARD + COMPLETION BAR ── */}
            <div className="profile-left-col">
                <div className="profile-glass-card">
                    <div className="profile-hero-top">
                        <UserAvatar
                            src={displayUser?.profile_photo}
                            name={displayUser?.name}
                            size={120}
                            ring={true}
                            editable={true}
                            onClick={() => {
                                if (photoInputRef.current) {
                                    photoInputRef.current.value = '';
                                    photoInputRef.current.click();
                                }
                            }}
                        />
                        <h1 className="profile-name-title">{displayUser?.name}</h1>
                        <span className="profile-role-badge">
                            <Icon name={isRecruiter ? 'briefcase' : 'user'} size={13} />
                            {isRecruiter ? 'Recruiter' : 'Candidate'}
                        </span>
                    </div>

                    {!isEditing ? (
                        <>
                            <div className="profile-meta-list">
                                <div className="profile-meta-item">
                                    <span className="profile-meta-icon"><Icon name="mail" size={15} /></span>
                                    <span>{displayUser?.email}</span>
                                </div>
                                <div className="profile-meta-item">
                                    <span className="profile-meta-icon"><Icon name="phone" size={15} /></span>
                                    <span>{displayUser?.phone || <em style={{ color: 'var(--text-muted)' }}>Add phone number</em>}</span>
                                </div>
                                <div className="profile-meta-item">
                                    <span className="profile-meta-icon"><Icon name="map-pin" size={15} /></span>
                                    <span>{displayUser?.location || <em style={{ color: 'var(--text-muted)' }}>Add location</em>}</span>
                                </div>
                                <div className="profile-meta-item">
                                    <span className="profile-meta-icon"><Icon name="linkedin" size={15} /></span>
                                    {displayUser?.linkedin ? (
                                        <a
                                            href={normalizeExternalUrl(displayUser.linkedin)}
                                            target="_blank"
                                            rel="noreferrer"
                                            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                                        >
                                            {displayUser.linkedin}
                                        </a>
                                    ) : (
                                        <em style={{ color: 'var(--text-muted)' }}>Add LinkedIn URL</em>
                                    )}
                                </div>
                                {isRecruiter && displayUser?.company_name && (
                                    <div className="profile-meta-item">
                                        <span className="profile-meta-icon"><Icon name="building" size={15} /></span>
                                        <span>{displayUser.company_name}</span>
                                    </div>
                                )}
                            </div>

                            <div className="profile-bio-box">
                                <div className="profile-bio-label">About</div>
                                <p className="profile-bio-text">
                                    {displayUser?.bio || 'Tell recruiters and candidates a bit about your background, expertise, and goals.'}
                                </p>
                            </div>

                            <button
                                className="btn btn-primary"
                                style={{ width: '100%' }}
                                onClick={() => setIsEditing(true)}
                            >
                                <Icon name="edit" size={16} />
                                <span>Edit Profile</span>
                            </button>
                        </>
                    ) : (
                        <form onSubmit={handleSaveProfile} className="profile-edit-form">
                            <div className="input-group">
                                <label className="input-label">Full Name *</label>
                                <input
                                    type="text"
                                    className="input-control"
                                    required
                                    value={editForm.name}
                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                />
                            </div>
                            <div className="input-group">
                                <label className="input-label">Phone</label>
                                <input
                                    ref={phoneInputRef}
                                    type="tel"
                                    className="input-control"
                                    placeholder="+1 (555) 123-4567"
                                    value={editForm.phone}
                                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                />
                            </div>
                            <div className="input-group">
                                <label className="input-label">Location</label>
                                <input
                                    ref={locationInputRef}
                                    type="text"
                                    className="input-control"
                                    placeholder="San Francisco, CA"
                                    value={editForm.location}
                                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                                />
                            </div>
                            <div className="input-group">
                                <label className="input-label">LinkedIn Profile</label>
                                <input
                                    ref={linkedinInputRef}
                                    type="text"
                                    className="input-control"
                                    placeholder="https://linkedin.com/in/username"
                                    value={editForm.linkedin}
                                    onChange={(e) => setEditForm({ ...editForm, linkedin: e.target.value })}
                                />
                            </div>
                            <div className="input-group">
                                <label className="input-label">Bio (2-3 sentences)</label>
                                <textarea
                                    ref={bioInputRef}
                                    className="input-control"
                                    rows={3}
                                    placeholder="Share a brief summary of your skills and career focus..."
                                    value={editForm.bio}
                                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    style={{ flex: 1 }}
                                    onClick={() => setIsEditing(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    style={{ flex: 1 }}
                                    disabled={savingProfile}
                                >
                                    {savingProfile ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>

                {/* FEATURE 3: Profile Completion Bar */}
                <div className="profile-glass-card">
                    <div className="completion-header">
                        <span className="completion-title">Profile {completion.percent}% complete</span>
                        <span className="completion-percent">{completion.percent}%</span>
                    </div>
                    <div className="completion-bar-track">
                        <div className="completion-bar-fill" style={{ width: `${completion.percent}%` }} />
                    </div>
                    <p className="completion-subtitle">
                        {completion.percent === 100
                            ? 'Awesome! Your profile is 100% ready for top matches.'
                            : 'Complete your profile to get better matches'}
                    </p>

                    {completion.suggestions.length > 0 && (
                        <div className="completion-suggestions">
                            {completion.suggestions.map((s) => (
                                <button
                                    key={s.key}
                                    type="button"
                                    className="completion-suggestion-btn"
                                    onClick={s.action}
                                >
                                    <span>{s.label} &rarr;</span>
                                    <span className="completion-suggestion-pct">+{s.weight}%</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* ── RIGHT SIDE: TABS ── */}
            <div className="profile-right-col">
                <div className="profile-tabs-bar">
                    {!isRecruiter ? (
                        <>
                            <button
                                className={`profile-tab-btn ${activeTab === 'applications' ? 'active' : ''}`}
                                onClick={() => setActiveTab('applications')}
                            >
                                <Icon name="briefcase" size={16} />
                                <span>My Applications</span>
                            </button>
                            <button
                                className={`profile-tab-btn ${activeTab === 'resume' ? 'active' : ''}`}
                                onClick={() => setActiveTab('resume')}
                            >
                                <Icon name="file-text" size={16} />
                                <span>My Resume</span>
                            </button>
                            <button
                                className={`profile-tab-btn ${activeTab === 'interviews' ? 'active' : ''}`}
                                onClick={() => setActiveTab('interviews')}
                            >
                                <Icon name="interview" size={16} />
                                <span>Interview History</span>
                            </button>
                            <button
                                className={`profile-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                                onClick={() => setActiveTab('settings')}
                            >
                                <Icon name="settings" size={16} />
                                <span>Account Settings</span>
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                className={`profile-tab-btn ${activeTab === 'jobs' ? 'active' : ''}`}
                                onClick={() => setActiveTab('jobs')}
                            >
                                <Icon name="briefcase" size={16} />
                                <span>My Jobs</span>
                            </button>
                            <button
                                className={`profile-tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
                                onClick={() => setActiveTab('analytics')}
                            >
                                <Icon name="chart" size={16} />
                                <span>Hiring Analytics</span>
                            </button>
                            <button
                                className={`profile-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                                onClick={() => setActiveTab('settings')}
                            >
                                <Icon name="settings" size={16} />
                                <span>Account Settings</span>
                            </button>
                        </>
                    )}
                </div>

                {/* ── CANDIDATE TAB 1: MY APPLICATIONS ── */}
                {!isRecruiter && activeTab === 'applications' && (
                    <div className="profile-glass-card profile-tab-panel">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
                            <div>
                                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>My Applications</h2>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                    Click any application to inspect full details and status
                                </p>
                            </div>
                            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/jobs')}>
                                <Icon name="search" size={14} />
                                <span>Browse Jobs</span>
                            </button>
                        </div>

                        {applications.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '42px 16px', color: 'var(--text-muted)' }}>
                                <Icon name="briefcase" size={36} style={{ opacity: 0.4, marginBottom: '10px' }} />
                                <p>You haven't applied to any jobs yet.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {applications.map((app) => {
                                    const meta = STATUS_META[app.status] || { color: 'slate', label: app.status };
                                    return (
                                        <div
                                            key={app.id}
                                            className="profile-app-card"
                                            onClick={() => setSelectedApp(app)}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                                <div className="company-logo-gradient">
                                                    {(app.company || app.job_title || 'S').charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                                                        {app.job_title}
                                                    </div>
                                                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                                        {app.company || 'SmartHire Partner'} &bull; Applied {new Date(app.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                                    </div>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                {typeof app.ai_score === 'number' && (
                                                    <span className="badge badge-indigo">AI Match: {app.ai_score}%</span>
                                                )}
                                                <span className={`badge badge-${meta.color}`}>{meta.label}</span>
                                                <Icon name="chevron-right" size={16} color="var(--text-muted)" />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* ── CANDIDATE TAB 2: MY RESUME ── */}
                {!isRecruiter && activeTab === 'resume' && (
                    <div className="profile-glass-card profile-tab-panel">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
                            <div>
                                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>My Saved Resume</h2>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                    Built with the AI Resume Studio
                                </p>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                {resumeData && (
                                    <button className="btn btn-secondary btn-sm" onClick={handleDownloadResumePDF}>
                                        <Icon name="download" size={14} />
                                        <span>Download PDF</span>
                                    </button>
                                )}
                                <button className="btn btn-primary btn-sm" onClick={() => navigate('/resume-builder')}>
                                    <Icon name="edit" size={14} />
                                    <span>{resumeData ? 'Edit Resume' : 'Create Resume'}</span>
                                </button>
                            </div>
                        </div>

                        {resumeData ? (
                            <div className="profile-resume-frame" ref={resumePrintRef}>
                                <ResumePreview resumeData={resumeData} />
                            </div>
                        ) : (
                            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
                                <Icon name="file-text" size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
                                <h4 style={{ color: 'var(--text-primary)', marginBottom: '6px' }}>No saved resume yet</h4>
                                <p style={{ fontSize: '0.85rem', maxWidth: '380px', margin: '0 auto 18px' }}>
                                    Create an ATS-optimized resume in minutes with our AI Resume Builder.
                                </p>
                                <button className="btn btn-primary" onClick={() => navigate('/resume-builder')}>
                                    <Icon name="sparkles" size={16} />
                                    <span>Launch AI Resume Builder</span>
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* ── CANDIDATE TAB 3: INTERVIEW HISTORY ── */}
                {!isRecruiter && activeTab === 'interviews' && (
                    <div className="profile-glass-card profile-tab-panel">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
                            <div>
                                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Interview History</h2>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                    Your past AI Interview Simulator practice sessions
                                </p>
                            </div>
                            <button className="btn btn-primary btn-sm" onClick={() => navigate('/interview-simulator')}>
                                <Icon name="interview" size={14} />
                                <span>Practice Again</span>
                            </button>
                        </div>

                        {interviewHistory.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
                                <Icon name="award" size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
                                <h4 style={{ color: 'var(--text-primary)', marginBottom: '6px' }}>No practice sessions recorded yet</h4>
                                <p style={{ fontSize: '0.85rem', maxWidth: '380px', margin: '0 auto 18px' }}>
                                    Complete a mock interview in the AI Interview Simulator to track your scores and feedback over time.
                                </p>
                                <button className="btn btn-primary" onClick={() => navigate('/interview-simulator')}>
                                    Start Mock Interview
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {interviewHistory.map((session) => {
                                    const score = Number(session.overallScore) || 0;
                                    const scoreColor = score >= 8 ? '#10B981' : score >= 6 ? '#38BDF8' : score >= 4 ? '#F59E0B' : '#EF4444';
                                    return (
                                        <div key={session._id} className="interview-history-card">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                                <div
                                                    className="interview-score-pill"
                                                    style={{
                                                        color: scoreColor,
                                                        borderColor: scoreColor,
                                                        background: `${scoreColor}18`
                                                    }}
                                                >
                                                    <span>{score}</span>
                                                    <span style={{ fontSize: '0.62rem', opacity: 0.8 }}>/10</span>
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                                                        {session.jobTitle}
                                                    </div>
                                                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                                        Practiced {new Date(session.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                                        {session.questions?.length ? ` • ${session.questions.length} Questions` : ''}
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                className="btn btn-secondary btn-sm"
                                                onClick={() => navigate('/interview-simulator')}
                                            >
                                                Practice Again
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* ── RECRUITER TAB 1: MY JOBS ── */}
                {isRecruiter && activeTab === 'jobs' && (
                    <div className="profile-glass-card profile-tab-panel">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '12px', flexWrap: 'wrap' }}>
                            <div>
                                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>My Posted Jobs</h2>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                    Manage active openings and review applicant counts
                                </p>
                            </div>
                            <button className="btn btn-primary btn-sm" onClick={() => navigate('/dashboard/recruiter?tab=jobs')}>
                                <Icon name="plus" size={14} />
                                <span>Manage in Workspace</span>
                            </button>
                        </div>

                        {myJobs.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
                                <Icon name="briefcase" size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
                                <p>You haven't posted any jobs yet.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {myJobs.map((job) => (
                                    <div key={job.id} className="profile-app-card" style={{ cursor: 'default' }}>
                                        <div style={{ flex: 1, minWidth: '220px' }}>
                                            <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                                                {job.title}
                                            </div>
                                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                {job.location || 'Remote'} &bull; Posted {new Date(job.created_at).toLocaleDateString()}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                            <span className="badge badge-indigo">
                                                {job.applicantCount} Applicant{job.applicantCount === 1 ? '' : 's'}
                                            </span>
                                            <button
                                                className="btn btn-secondary btn-sm"
                                                onClick={() =>
                                                    setEditingJob({
                                                        ...job,
                                                        required_skills: Array.isArray(job.required_skills)
                                                            ? job.required_skills.join(', ')
                                                            : job.required_skills || ''
                                                    })
                                                }
                                            >
                                                <Icon name="edit" size={14} />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                className="btn btn-danger btn-sm"
                                                onClick={() => handleDeleteJob(job.id)}
                                            >
                                                <Icon name="trash" size={14} />
                                                <span>Delete</span>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ── RECRUITER TAB 2: HIRING ANALYTICS ── */}
                {isRecruiter && activeTab === 'analytics' && (
                    <div className="profile-tab-panel" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div className="profile-glass-card">
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '4px' }}>
                                Total Applications Received per Job
                            </h3>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                                Candidate volume across each of your active job postings
                            </p>
                            {recruiterAnalytics.appsPerJob.length === 0 ? (
                                <p style={{ color: 'var(--text-muted)', padding: '24px 0', textAlign: 'center' }}>
                                    Post jobs to see application volume analytics.
                                </p>
                            ) : (
                                <div style={{ width: '100%', height: 250 }}>
                                    <ResponsiveContainer>
                                        <BarChart data={recruiterAnalytics.appsPerJob}>
                                            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                                            <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                                            <YAxis stroke="var(--text-muted)" fontSize={12} allowDecimals={false} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'var(--bg-surface-elevated)',
                                                    border: '1px solid var(--border-default)',
                                                    borderRadius: '8px'
                                                }}
                                            />
                                            <Bar dataKey="applications" name="Applications" fill="#7065F0" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                            <div className="profile-glass-card">
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '4px' }}>
                                    Average AI Score per Job
                                </h3>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                                    Mean AI candidate match score (0-100)
                                </p>
                                {recruiterAnalytics.appsPerJob.length === 0 ? (
                                    <p style={{ color: 'var(--text-muted)', padding: '24px 0', textAlign: 'center' }}>
                                        No AI scores yet.
                                    </p>
                                ) : (
                                    <div style={{ width: '100%', height: 230 }}>
                                        <ResponsiveContainer>
                                            <BarChart data={recruiterAnalytics.appsPerJob}>
                                                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                                                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                                                <YAxis stroke="var(--text-muted)" domain={[0, 100]} fontSize={11} />
                                                <Tooltip
                                                    contentStyle={{
                                                        backgroundColor: 'var(--bg-surface-elevated)',
                                                        border: '1px solid var(--border-default)',
                                                        borderRadius: '8px'
                                                    }}
                                                />
                                                <Bar dataKey="avgScore" name="Avg AI Score" fill="#A855F7" radius={[6, 6, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </div>

                            <div className="profile-glass-card">
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '4px' }}>
                                    Application Status Breakdown
                                </h3>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                                    Distribution across hiring pipeline stages
                                </p>
                                {recruiterAnalytics.statusPie.length === 0 ? (
                                    <p style={{ color: 'var(--text-muted)', padding: '24px 0', textAlign: 'center' }}>
                                        No applications yet.
                                    </p>
                                ) : (
                                    <div style={{ width: '100%', height: 230 }}>
                                        <ResponsiveContainer>
                                            <PieChart>
                                                <Pie
                                                    data={recruiterAnalytics.statusPie}
                                                    cx="50%"
                                                    cy="45%"
                                                    innerRadius={48}
                                                    outerRadius={75}
                                                    paddingAngle={4}
                                                    dataKey="value"
                                                >
                                                    {recruiterAnalytics.statusPie.map((entry, idx) => (
                                                        <Cell key={`cell-${idx}`} fill={entry.color} />
                                                    ))}
                                                </Pie>
                                                <Tooltip
                                                    contentStyle={{
                                                        backgroundColor: 'var(--bg-surface-elevated)',
                                                        border: '1px solid var(--border-default)',
                                                        borderRadius: '8px'
                                                    }}
                                                />
                                                <Legend wrapperStyle={{ fontSize: '12px' }} />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── ACCOUNT SETTINGS TAB (BOTH ROLES) ── */}
                {activeTab === 'settings' && (
                    <div className="profile-tab-panel" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {isRecruiter && (
                            <div className="profile-glass-card">
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '4px' }}>Company Details</h3>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                                    Displayed on your job postings and candidate communications
                                </p>
                                <form onSubmit={handleSaveCompanyInfo}>
                                    <div className="input-group">
                                        <label className="input-label">Company Name</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            placeholder="e.g. TechCorp Inc."
                                            value={companyForm.company_name}
                                            onChange={(e) => setCompanyForm({ ...companyForm, company_name: e.target.value })}
                                        />
                                    </div>
                                    <div className="input-group">
                                        <label className="input-label">Company Website</label>
                                        <input
                                            type="text"
                                            className="input-control"
                                            placeholder="https://techcorp.com"
                                            value={companyForm.company_website}
                                            onChange={(e) => setCompanyForm({ ...companyForm, company_website: e.target.value })}
                                        />
                                    </div>
                                    <button type="submit" className="btn btn-primary" disabled={savingCompany}>
                                        {savingCompany ? 'Saving...' : 'Save Company Info'}
                                    </button>
                                </form>
                            </div>
                        )}

                        <div className="profile-glass-card">
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '4px' }}>Change Password</h3>
                            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                                Keep your account secure with a strong password
                            </p>
                            <form onSubmit={handleChangePassword}>
                                <div className="input-group">
                                    <label className="input-label">Current Password</label>
                                    <input
                                        type="password"
                                        className="input-control"
                                        required
                                        value={passwordForm.currentPassword}
                                        onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label className="input-label">New Password</label>
                                    <input
                                        type="password"
                                        className="input-control"
                                        required
                                        minLength={6}
                                        value={passwordForm.newPassword}
                                        onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label className="input-label">Confirm New Password</label>
                                    <input
                                        type="password"
                                        className="input-control"
                                        required
                                        minLength={6}
                                        value={passwordForm.confirmPassword}
                                        onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                    />
                                </div>
                                <button type="submit" className="btn btn-primary" disabled={changingPassword}>
                                    {changingPassword ? 'Updating...' : 'Update Password'}
                                </button>
                            </form>
                        </div>

                        <div className="profile-glass-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                            <div>
                                <h3 style={{ fontSize: '1.02rem', fontWeight: 700, marginBottom: '4px' }}>Email Notifications</h3>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                    Receive email alerts for application updates, interview slots, and AI evaluations
                                </p>
                            </div>
                            <label className="toggle-switch">
                                <input
                                    type="checkbox"
                                    checked={emailNotifications}
                                    onChange={(e) => handleToggleNotifications(e.target.checked)}
                                />
                                <span className="toggle-slider" />
                            </label>
                        </div>

                        {!isRecruiter && (
                            <div className="profile-glass-card" style={{ borderColor: 'var(--error-border)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                                    <div>
                                        <h3 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#F87171', marginBottom: '4px' }}>
                                            Danger Zone
                                        </h3>
                                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                            Permanently delete your account, applications, and saved resumes.
                                        </p>
                                    </div>
                                    <button className="btn btn-danger" onClick={() => setShowDeleteModal(true)}>
                                        <Icon name="trash" size={15} />
                                        <span>Delete Account</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ── PHOTO CROP MODAL ── */}
            {cropFile && (
                <AvatarCropModal
                    file={cropFile}
                    onClose={() => setCropFile(null)}
                    onSaved={handlePhotoSaved}
                />
            )}

            {/* ── CANDIDATE APPLICATION DETAIL MODAL ── */}
            {selectedApp && (
                <div className="modal-backdrop" onClick={() => setSelectedApp(null)}>
                    <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <h3 className="modal-title">{selectedApp.job_title}</h3>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                    {selectedApp.company || 'SmartHire Partner'} &bull; {selectedApp.job_location || 'Remote'}
                                </p>
                            </div>
                            <button className="btn-icon" onClick={() => setSelectedApp(null)}>
                                <Icon name="close" size={18} />
                            </button>
                        </div>
                        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                                <span className={`badge badge-${(STATUS_META[selectedApp.status] || { color: 'slate' }).color}`}>
                                    {(STATUS_META[selectedApp.status] || { label: selectedApp.status }).label}
                                </span>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                    Submitted {new Date(selectedApp.created_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                                </span>
                            </div>

                            {typeof selectedApp.ai_score === 'number' && (
                                <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--primary-subtle)', border: '1px solid rgba(112,101,240,0.3)' }}>
                                    <strong>AI Match Score:</strong> {selectedApp.ai_score}/100
                                </div>
                            )}

                            {selectedApp.job_description && (
                                <div>
                                    <div className="profile-bio-label">Role Description</div>
                                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{selectedApp.job_description}</p>
                                </div>
                            )}

                            {selectedApp.cover_letter && (
                                <div>
                                    <div className="profile-bio-label">Your Cover Letter</div>
                                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{selectedApp.cover_letter}</p>
                                </div>
                            )}

                            {selectedApp.resume_url && (
                                <a
                                    href={`${API_BASE_URL}/uploads/${selectedApp.resume_url}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn btn-secondary btn-sm"
                                    style={{ alignSelf: 'flex-start' }}
                                >
                                    <Icon name="file-text" size={14} />
                                    <span>View Submitted Resume</span>
                                </a>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-secondary" onClick={() => setSelectedApp(null)}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── EDIT JOB MODAL (RECRUITER) ── */}
            {editingJob && (
                <div className="modal-backdrop" onClick={() => setEditingJob(null)}>
                    <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3 className="modal-title">Edit Job Posting</h3>
                            <button className="btn-icon" onClick={() => setEditingJob(null)}>
                                <Icon name="close" size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateJob}>
                            <div className="modal-body">
                                <div className="input-group">
                                    <label className="input-label">Job Title *</label>
                                    <input
                                        type="text"
                                        className="input-control"
                                        required
                                        value={editingJob.title}
                                        onChange={(e) => setEditingJob({ ...editingJob, title: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label className="input-label">Location *</label>
                                    <input
                                        type="text"
                                        className="input-control"
                                        required
                                        value={editingJob.location || ''}
                                        onChange={(e) => setEditingJob({ ...editingJob, location: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label className="input-label">Required Skills (comma separated) *</label>
                                    <input
                                        type="text"
                                        className="input-control"
                                        required
                                        value={editingJob.required_skills || ''}
                                        onChange={(e) => setEditingJob({ ...editingJob, required_skills: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label className="input-label">Description *</label>
                                    <textarea
                                        className="input-control"
                                        rows={4}
                                        required
                                        value={editingJob.description}
                                        onChange={(e) => setEditingJob({ ...editingJob, description: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-ghost" onClick={() => setEditingJob(null)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={savingJob}>
                                    {savingJob ? 'Saving...' : 'Save Job'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── DELETE ACCOUNT CONFIRMATION MODAL ── */}
            {showDeleteModal && (
                <div className="modal-backdrop" onClick={() => setShowDeleteModal(false)}>
                    <div className="modal-dialog" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3 className="modal-title" style={{ color: '#F87171' }}>Delete Account</h3>
                            <button className="btn-icon" onClick={() => setShowDeleteModal(false)}>
                                <Icon name="close" size={18} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                This action is permanent and cannot be undone. All of your applications, resumes, and interview history will be permanently deleted.
                            </p>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-ghost" onClick={() => setShowDeleteModal(false)} disabled={deletingAccount}>
                                Cancel
                            </button>
                            <button className="btn btn-danger" onClick={handleDeleteAccount} disabled={deletingAccount}>
                                {deletingAccount ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProfilePage;
