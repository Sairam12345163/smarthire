import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api, { API_BASE_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import AIScoreBadge from '../components/AIScoreBadge';
import Icon from '../components/Icons';
import UserAvatar from '../components/UserAvatar';
import AvatarCropModal, { validatePhotoFile } from '../components/AvatarCropModal';
import AnimatedCounter from '../components/AnimatedCounter';
import ActivityFeed from '../components/ActivityFeed';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import './Dashboard.css';

const RecruiterDashboard = () => {
    const { user, updateUser } = useAuth();
    const { showToast } = useNotifications();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const currentTab = searchParams.get('tab') || 'overview';
    const fileInputRef = useRef(null);
    const [cropFile, setCropFile] = useState(null);
    const [activities, setActivities] = useState([]);
    const [activityLoading, setActivityLoading] = useState(true);

    const [jobs, setJobs] = useState([]);
    const [allApplications, setAllApplications] = useState([]);
    const [loading, setLoading] = useState(true);

    const [stats, setStats] = useState({
        totalJobs: 0,
        totalApplications: 0,
        interviewsScheduled: 0,
        pendingReviews: 0
    });

    // Analytics data
    const [analyticsData, setAnalyticsData] = useState([]);
    const [scoreDistData, setScoreDistData] = useState([]);
    const [skillsHeatmapData, setSkillsHeatmapData] = useState([]);

    // Modals
    const [showCreateJobModal, setShowCreateJobModal] = useState(false);
    const [newJob, setNewJob] = useState({ title: '', description: '', required_skills: '', location: '' });
    const [submittingJob, setSubmittingJob] = useState(false);

    // AI Candidate Intelligence Modal
    const [activeCandidateApp, setActiveCandidateApp] = useState(null);
    const [aiResult, setAiResult] = useState(null);
    const [analyzingAppId, setAnalyzingAppId] = useState(null);
    const [semanticLoadingId, setSemanticLoadingId] = useState(null);
    const [rankBySemantic, setRankBySemantic] = useState(false);
    const [rankingLoading, setRankingLoading] = useState(false);
    const [rankedApps, setRankedApps] = useState([]);
    const [selectedRankJobId, setSelectedRankJobId] = useState('all');

    // Scheduler form inside modal
    const [showScheduleForm, setShowScheduleForm] = useState(false);
    const [slot1, setSlot1] = useState('');
    const [slot2, setSlot2] = useState('');
    const [slot3, setSlot3] = useState('');
    const [schedulingLoading, setSchedulingLoading] = useState(false);

    // Search & Filter in Jobs / Candidates view
    const [filterQuery, setFilterQuery] = useState('');

    const setTab = (tabName) => {
        setSearchParams(tabName === 'overview' ? {} : { tab: tabName });
    };

    const fetchDashboardData = async () => {
        try {
            const response = await api.get('/api/jobs');
            const myJobs = response.data.filter(j => j.recruiter_id === user.id);
            setJobs(myJobs);

            let appsCollector = [];
            let totalApps = 0;
            let pendingReviewsCount = 0;
            let interviewsScheduledCount = 0;
            const allSkillsMap = {};
            const scoresMap = { green: 0, yellow: 0, red: 0 };
            const dailyCounts = {};

            const appPromises = myJobs.map(async (job) => {
                const res = await api.get(`/api/applications/job/${job.id}`);
                const apps = res.data;
                totalApps += apps.length;

                apps.forEach(app => {
                    const enriched = { ...app, job_title: job.title, job_location: job.location };
                    appsCollector.push(enriched);

                    if (app.status === 'applied') pendingReviewsCount++;
                    if (app.status === 'interview') interviewsScheduledCount++;

                    const dateStr = new Date(app.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                    dailyCounts[dateStr] = (dailyCounts[dateStr] || 0) + 1;

                    if (app.ai_score) {
                        if (app.ai_score >= 70) scoresMap.green++;
                        else if (app.ai_score >= 40) scoresMap.yellow++;
                        else scoresMap.red++;
                    }
                });

                const skills = typeof job.required_skills === 'string'
                    ? job.required_skills.split(',')
                    : job.required_skills || [];
                skills.forEach(s => {
                    const skillClean = s.trim();
                    if (skillClean) {
                        allSkillsMap[skillClean] = (allSkillsMap[skillClean] || 0) + apps.length;
                    }
                });
            });

            await Promise.all(appPromises);

            setAllApplications(appsCollector);
            setStats({
                totalJobs: myJobs.length,
                totalApplications: totalApps,
                interviewsScheduled: interviewsScheduledCount,
                pendingReviews: pendingReviewsCount
            });

            const lineData = Object.keys(dailyCounts).map(date => ({
                date,
                applications: dailyCounts[date]
            }));
            setAnalyticsData(lineData.length > 0 ? lineData : [
                { date: 'Oct 20', applications: 1 },
                { date: 'Oct 21', applications: 3 },
                { date: 'Oct 22', applications: 2 },
                { date: 'Oct 23', applications: 5 },
                { date: 'Oct 24', applications: 4 }
            ]);

            setScoreDistData([
                { name: '70%+ (High Match)', value: scoresMap.green || 2, color: '#10B981' },
                { name: '40%-70% (Medium)', value: scoresMap.yellow || 3, color: '#F59E0B' },
                { name: '<40% (Low Match)', value: scoresMap.red || 1, color: '#EF4444' }
            ]);

            const parsedSkillsHeatmap = Object.keys(allSkillsMap).map(name => ({
                name,
                count: allSkillsMap[name] || 1
            })).sort((a, b) => b.count - a.count).slice(0, 6);

            setSkillsHeatmapData(parsedSkillsHeatmap.length > 0 ? parsedSkillsHeatmap : [
                { name: 'React', count: 8 },
                { name: 'JavaScript', count: 12 },
                { name: 'Node.js', count: 6 },
                { name: 'SQL', count: 5 }
            ]);

            try {
                const actRes = await api.get('/api/profile/activity');
                setActivities(actRes.data || []);
            } catch (actErr) {
                console.error('Failed to load activity feed:', actErr);
            } finally {
                setActivityLoading(false);
            }

        } catch (err) {
            console.error('Failed to load dashboard data', err);
            setActivityLoading(false);
        } finally {
            setLoading(false);
        }
    };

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

    useEffect(() => {
        if (user?.id) fetchDashboardData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);

    // Status change
    const handleStatusChange = async (appId, newStatus) => {
        try {
            await api.put(`/api/applications/${appId}/status`, { status: newStatus });
            setAllApplications(prev => prev.map(a => a.id === appId ? { ...a, status: newStatus } : a));
            if (activeCandidateApp && activeCandidateApp.id === appId) {
                setActiveCandidateApp(prev => ({ ...prev, status: newStatus }));
            }
            fetchDashboardData();
        } catch (err) {
            alert('Failed to update status.');
        }
    };

    // AI Analysis trigger
    const handleAnalyzeCandidate = async (app) => {
        setAnalyzingAppId(app.id);
        try {
            const res = await api.post(`/api/ai/analyze/${app.id}`);
            setAiResult(res.data);
            const semScore = typeof res.data.semanticScore === 'number' ? res.data.semanticScore : app.semanticScore;
            setActiveCandidateApp({ ...app, ai_score: res.data.score, semanticScore: semScore, semantic_score: semScore });
            setAllApplications(prev => prev.map(a => a.id === app.id ? { ...a, ai_score: res.data.score, semanticScore: semScore, semantic_score: semScore } : a));
            setRankedApps(prev => prev.map(a => a.id === app.id ? { ...a, ai_score: res.data.score, semanticScore: semScore, semantic_score: semScore } : a));
        } catch (err) {
            alert('AI Analysis failed: ' + (err.response?.data?.message || err.message));
        } finally {
            setAnalyzingAppId(null);
        }
    };

    // Local Semantic Match trigger (no Claude API)
    const handleSemanticMatch = async (app) => {
        setSemanticLoadingId(app.id);
        try {
            const res = await api.post(`/api/ai/semantic/${app.id}`);
            const semScore = res.data.semanticScore;
            setAllApplications(prev => prev.map(a => a.id === app.id ? { ...a, semanticScore: semScore, semantic_score: semScore } : a));
            setRankedApps(prev => {
                const updated = prev.map(a => a.id === app.id ? { ...a, semanticScore: semScore, semantic_score: semScore } : a);
                return [...updated].sort((a, b) => (b.semanticScore ?? -1) - (a.semanticScore ?? -1));
            });
            if (activeCandidateApp && activeCandidateApp.id === app.id) {
                setActiveCandidateApp(prev => ({ ...prev, semanticScore: semScore, semantic_score: semScore }));
            }
            showToast(`Semantic match computed: ${semScore}%`, 'ai_analysis_ready');
        } catch (err) {
            showToast('Semantic match failed: ' + (err.response?.data?.message || err.message), 'status_updated');
        } finally {
            setSemanticLoadingId(null);
        }
    };

    // Rank applicants using GET /api/ai/rank/:jobId
    const fetchSemanticRanking = async (targetJobId) => {
        if (jobs.length === 0) return;
        setRankingLoading(true);
        try {
            const jobIds = targetJobId && targetJobId !== 'all'
                ? [targetJobId]
                : jobs.map(j => j.id);
            const responses = await Promise.all(
                jobIds.map(id => api.get(`/api/ai/rank/${id}`))
            );
            const combined = responses.flatMap(r => r.data || []);
            combined.sort((a, b) => (b.semanticScore ?? -1) - (a.semanticScore ?? -1));
            setRankedApps(combined);
        } catch (err) {
            showToast('Failed to rank applicants: ' + (err.response?.data?.message || err.message), 'status_updated');
            setRankBySemantic(false);
        } finally {
            setRankingLoading(false);
        }
    };

    const handleToggleRankBySemantic = async () => {
        const nextState = !rankBySemantic;
        setRankBySemantic(nextState);
        if (nextState) {
            await fetchSemanticRanking(selectedRankJobId);
        }
    };

    const handleJobFilterForRankChange = async (jobIdVal) => {
        setSelectedRankJobId(jobIdVal);
        if (rankBySemantic) {
            await fetchSemanticRanking(jobIdVal);
        }
    };

    // Render Semantic Match gradient badge
    const renderSemanticBadge = (score) => {
        if (typeof score !== 'number') {
            return (
                <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    background: 'var(--bg-surface-elevated)',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)'
                }}>
                    Not scored
                </span>
            );
        }

        let gradient = 'linear-gradient(135deg, #DC2626, #EF4444)';
        if (score >= 70) {
            gradient = 'linear-gradient(135deg, #059669, #10B981)';
        } else if (score >= 40) {
            gradient = 'linear-gradient(135deg, #D97706, #F59E0B)';
        }

        return (
            <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '9999px',
                fontSize: '0.76rem',
                fontWeight: 700,
                color: '#FFFFFF',
                background: gradient,
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
                fontVariantNumeric: 'tabular-nums'
            }}>
                {score}%
            </span>
        );
    };

    // Open candidate evaluation modal
    const handleOpenCandidateModal = async (app) => {
        setActiveCandidateApp(app);
        setShowScheduleForm(false);
        if (app.candidate_id) {
            api.post(`/api/profile/view/${app.candidate_id}`).catch(() => {});
        }
        if (app.mongo_result_id || app.ai_score) {
            try {
                const res = await api.get(`/api/ai/result/${app.id}`);
                setAiResult(res.data);
            } catch (err) {
                console.log('No saved mongo result, will allow analyze button');
                setAiResult(null);
            }
        } else {
            setAiResult(null);
        }
    };

    // Propose Interview Slots
    const handleProposeSchedule = async (e) => {
        e.preventDefault();
        if (!slot1 || !slot2 || !slot3) {
            alert('Please specify all 3 slot options.');
            return;
        }
        setSchedulingLoading(true);
        try {
            await api.post('/api/schedule/propose', { 
                applicationId: activeCandidateApp.id, 
                slots: [slot1, slot2, slot3] 
            });
            alert('Interview slots sent to candidate!');
            setShowScheduleForm(false);
            setSlot1(''); setSlot2(''); setSlot3('');
            fetchDashboardData();
        } catch (err) {
            alert('Failed to propose interview slots: ' + (err.response?.data?.message || err.message));
        } finally {
            setSchedulingLoading(false);
        }
    };

    // Create Job
    const handleCreateJob = async (e) => {
        e.preventDefault();
        setSubmittingJob(true);
        try {
            const res = await api.post('/api/jobs', newJob);
            setJobs(prev => [res.data, ...prev]);
            setShowCreateJobModal(false);
            setNewJob({ title: '', description: '', required_skills: '', location: '' });
            fetchDashboardData();
        } catch (err) {
            alert('Failed to create job: ' + (err.response?.data?.message || err.message));
        } finally {
            setSubmittingJob(false);
        }
    };

    // Export PDF Report
    const handleExportPDF = () => {
        window.print();
    };

    // Filtered applications
    const filteredApps = useMemo(() => {
        const sourceList = rankBySemantic ? rankedApps : allApplications;
        let list = sourceList;
        if (selectedRankJobId !== 'all') {
            list = list.filter(a => String(a.job_id) === String(selectedRankJobId));
        }
        if (!filterQuery) return list;
        const q = filterQuery.toLowerCase();
        return list.filter(a => 
            a.candidate_name?.toLowerCase().includes(q) ||
            a.candidate_email?.toLowerCase().includes(q) ||
            a.job_title?.toLowerCase().includes(q)
        );
    }, [allApplications, rankedApps, rankBySemantic, selectedRankJobId, filterQuery]);

    // Filtered jobs
    const filteredJobs = useMemo(() => {
        if (!filterQuery) return jobs;
        const q = filterQuery.toLowerCase();
        return jobs.filter(j => 
            j.title?.toLowerCase().includes(q) ||
            j.location?.toLowerCase().includes(q)
        );
    }, [jobs, filterQuery]);

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0', gap: '16px' }}>
                <div className="spinner" style={{ width: '32px', height: '32px', borderColor: 'var(--border-strong)', borderTopColor: 'var(--primary)' }} />
                <p style={{ color: 'var(--text-muted)' }}>Loading Recruiter Workspace...</p>
            </div>
        );
    }

    return (
        <div className="dashboard-container">
            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelect}
                style={{ display: 'none' }}
            />

            {/* Header */}
            <div className="dashboard-header-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <UserAvatar
                        src={user?.profile_photo}
                        name={user?.name}
                        size={56}
                        ring={true}
                        editable={true}
                        onClick={() => {
                            if (fileInputRef.current) {
                                fileInputRef.current.value = '';
                                fileInputRef.current.click();
                            }
                        }}
                    />
                    <div className="dashboard-title-group">
                        <h1 className="dashboard-heading">Hiring Overview</h1>
                        <p className="dashboard-subheading">
                            Welcome back, {user?.name}. Monitor active jobs, evaluate candidates, and manage your hiring pipeline.
                        </p>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                        className="btn btn-secondary"
                        onClick={() => navigate('/profile')}
                    >
                        <Icon name="user" size={16} />
                        <span>View Profile</span>
                    </button>
                    <button 
                        className="btn btn-primary"
                        onClick={() => setShowCreateJobModal(true)}
                    >
                        <Icon name="plus" size={16} />
                        <span>Post New Job</span>
                    </button>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="dashboard-tabs">
                <button 
                    className={`dashboard-tab-btn ${currentTab === 'overview' ? 'active' : ''}`}
                    onClick={() => setTab('overview')}
                >
                    <Icon name="overview" size={16} />
                    <span>Overview</span>
                </button>

                <button 
                    className={`dashboard-tab-btn ${currentTab === 'jobs' ? 'active' : ''}`}
                    onClick={() => setTab('jobs')}
                >
                    <Icon name="briefcase" size={16} />
                    <span>Job Postings</span>
                    <span className="tab-badge">{stats.totalJobs}</span>
                </button>

                <button 
                    className={`dashboard-tab-btn ${currentTab === 'candidates' ? 'active' : ''}`}
                    onClick={() => setTab('candidates')}
                >
                    <Icon name="users" size={16} />
                    <span>Candidates</span>
                    <span className="tab-badge">{allApplications.length}</span>
                </button>

                <button 
                    className={`dashboard-tab-btn ${currentTab === 'pipeline' ? 'active' : ''}`}
                    onClick={() => setTab('pipeline')}
                >
                    <Icon name="kanban" size={16} />
                    <span>Pipeline</span>
                </button>

                <button 
                    className={`dashboard-tab-btn ${currentTab === 'analytics' ? 'active' : ''}`}
                    onClick={() => setTab('analytics')}
                >
                    <Icon name="chart" size={16} />
                    <span>Analytics</span>
                </button>
            </div>

            {/* Metric Cards (Visible on Overview & Analytics) */}
            {(currentTab === 'overview' || currentTab === 'analytics') && (
                <div className="stats-overview-grid">
                    <div className="stat-tile">
                        <div className="stat-tile-info">
                            <span className="stat-tile-label">Active Job Openings</span>
                            <span className="stat-tile-value"><AnimatedCounter value={stats.totalJobs} /></span>
                        </div>
                        <div className="stat-tile-icon-box indigo">
                            <Icon name="briefcase" size={22} />
                        </div>
                    </div>

                    <div className="stat-tile">
                        <div className="stat-tile-info">
                            <span className="stat-tile-label">Total Applications</span>
                            <span className="stat-tile-value"><AnimatedCounter value={stats.totalApplications} /></span>
                        </div>
                        <div className="stat-tile-icon-box emerald">
                            <Icon name="file-text" size={22} />
                        </div>
                    </div>

                    <div className="stat-tile">
                        <div className="stat-tile-info">
                            <span className="stat-tile-label">Interviews Scheduled</span>
                            <span className="stat-tile-value"><AnimatedCounter value={stats.interviewsScheduled} /></span>
                        </div>
                        <div className="stat-tile-icon-box sky">
                            <Icon name="calendar" size={22} />
                        </div>
                    </div>

                    <div className="stat-tile">
                        <div className="stat-tile-info">
                            <span className="stat-tile-label">Pending Reviews</span>
                            <span className="stat-tile-value"><AnimatedCounter value={stats.pendingReviews} /></span>
                        </div>
                        <div className="stat-tile-icon-box amber">
                            <Icon name="clock" size={22} />
                        </div>
                    </div>
                </div>
            )}

            {/* ── TAB 1: OVERVIEW ── */}
            {currentTab === 'overview' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    {/* Recent Applications Section */}
                    <div className="card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                            <div>
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                    Recent Applications
                                </h3>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                    Candidates requiring screening or interview coordination
                                </p>
                            </div>
                            <button className="btn btn-ghost btn-sm" onClick={() => setTab('candidates')}>
                                View All ({allApplications.length})
                            </button>
                        </div>

                        {allApplications.length === 0 ? (
                            <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                <Icon name="file-text" size={36} color="var(--text-muted)" style={{ marginBottom: '8px', opacity: 0.5 }} />
                                <p>No applications received yet. Post a job or share your openings.</p>
                                <button className="btn btn-secondary btn-sm" onClick={() => setShowCreateJobModal(true)} style={{ marginTop: '12px' }}>
                                    Create New Job
                                </button>
                            </div>
                        ) : (
                            <div className="table-wrapper">
                                <table className="table-modern">
                                    <thead>
                                        <tr>
                                            <th>Candidate</th>
                                            <th>Position</th>
                                            <th>Applied On</th>
                                            <th>Status</th>
                                            <th>AI Score</th>
                                            <th>Semantic Match</th>
                                            <th style={{ textAlign: 'right' }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {allApplications.slice(0, 5).map(app => (
                                            <tr key={app.id}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                        <UserAvatar
                                                            src={app.candidate_photo}
                                                            name={app.candidate_name}
                                                            size={32}
                                                            ring={true}
                                                        />
                                                        <div>
                                                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                                                {app.candidate_name}
                                                            </div>
                                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                                {app.candidate_email}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                                                        {app.job_title}
                                                    </span>
                                                </td>
                                                <td style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
                                                    {new Date(app.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                </td>
                                                <td>
                                                    <select
                                                        value={app.status}
                                                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                                        className={`status-pill-select status-${app.status}`}
                                                    >
                                                        <option value="applied">Applied</option>
                                                        <option value="reviewed">Under Review</option>
                                                        <option value="interview">Interview</option>
                                                        <option value="accepted">Accepted</option>
                                                        <option value="rejected">Rejected</option>
                                                    </select>
                                                </td>
                                                <td>
                                                    <div 
                                                        style={{ cursor: 'pointer', display: 'inline-block' }}
                                                        onClick={() => handleOpenCandidateModal(app)}
                                                    >
                                                        <AIScoreBadge score={app.ai_score} size={36} />
                                                    </div>
                                                </td>
                                                <td>
                                                    {renderSemanticBadge(app.semanticScore ?? app.semantic_score)}
                                                </td>
                                                <td style={{ textAlign: 'right' }}>
                                                    <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                        <button
                                                            className="btn btn-secondary btn-sm"
                                                            onClick={() => handleOpenCandidateModal(app)}
                                                            title="View Evaluation"
                                                        >
                                                            <span>Evaluate</span>
                                                        </button>
                                                        <button
                                                            className="btn btn-secondary btn-sm"
                                                            onClick={() => handleSemanticMatch(app)}
                                                            disabled={semanticLoadingId === app.id}
                                                            title="Compute local embedding similarity"
                                                        >
                                                            {semanticLoadingId === app.id ? (
                                                                <span className="spinner" style={{ width: '12px', height: '12px' }} />
                                                            ) : (
                                                                <span>Semantic Match</span>
                                                            )}
                                                        </button>
                                                        <button
                                                            className="btn btn-primary btn-sm"
                                                            onClick={() => handleAnalyzeCandidate(app)}
                                                            disabled={analyzingAppId === app.id}
                                                            title="Analyze with Claude AI"
                                                        >
                                                            {analyzingAppId === app.id ? (
                                                                <span className="spinner" style={{ width: '12px', height: '12px' }} />
                                                            ) : (
                                                                <>
                                                                    <Icon name="sparkles" size={13} />
                                                                    <span>AI Score</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Quick Charts Preview */}
                    <div className="analytics-grid">
                        <div className="card">
                            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>
                                Application Volume Over Time
                            </h3>
                            <div style={{ width: '100%', height: 220 }}>
                                <ResponsiveContainer>
                                    <LineChart data={analyticsData}>
                                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                                        <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={12} />
                                        <YAxis stroke="var(--text-muted)" fontSize={12} allowDecimals={false} />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-default)', borderRadius: '8px' }}
                                            labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                                        />
                                        <Line type="monotone" dataKey="applications" stroke="#7065F0" strokeWidth={2.5} dot={{ r: 4, fill: '#7065F0' }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="card">
                            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>
                                AI Candidate Score Distribution
                            </h3>
                            <div style={{ width: '100%', height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={scoreDistData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={55}
                                            outerRadius={80}
                                            paddingAngle={4}
                                            dataKey="value"
                                        >
                                            {scoreDistData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-default)', borderRadius: '8px' }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Recent Activity Feed */}
                    <ActivityFeed activities={activities} loading={activityLoading} />
                </div>
            )}

            {/* ── TAB 2: JOB POSTINGS ── */}
            {currentTab === 'jobs' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                        <div style={{ position: 'relative', width: '300px' }}>
                            <Icon name="search" size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                            <input
                                type="text"
                                className="input-control"
                                placeholder="Search by title or location..."
                                value={filterQuery}
                                onChange={(e) => setFilterQuery(e.target.value)}
                                style={{ paddingLeft: '36px' }}
                            />
                        </div>
                        <button className="btn btn-primary" onClick={() => setShowCreateJobModal(true)}>
                            <Icon name="plus" size={16} />
                            <span>Create New Job</span>
                        </button>
                    </div>

                    {filteredJobs.length === 0 ? (
                        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
                            <Icon name="briefcase" size={40} color="var(--text-muted)" style={{ opacity: 0.5, marginBottom: '12px' }} />
                            <p>No job postings match your filter.</p>
                            <button className="btn btn-secondary btn-sm" onClick={() => setFilterQuery('')} style={{ marginTop: '10px' }}>
                                Clear search
                            </button>
                        </div>
                    ) : (
                        filteredJobs.map(job => {
                            const jobApps = allApplications.filter(a => a.job_id === job.id);
                            return (
                                <div key={job.id} className="recruiter-job-card">
                                    <div className="recruiter-job-card-header">
                                        <div className="job-header-left">
                                            <div className="user-avatar-circle" style={{ width: '40px', height: '40px' }}>
                                                {job.title?.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="job-header-title">{job.title}</div>
                                                <div className="job-header-meta">
                                                    <span>📍 {job.location}</span>
                                                    <span>•</span>
                                                    <span>Posted recently</span>
                                                    <span>•</span>
                                                    <span className="badge badge-indigo">{jobApps.length} Applicants</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <button 
                                                className="btn btn-secondary btn-sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setFilterQuery(job.title);
                                                    setTab('candidates');
                                                }}
                                            >
                                                Inspect Candidates ({jobApps.length})
                                            </button>
                                        </div>
                                    </div>
                                    <div className="recruiter-job-card-body">
                                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '12px', lineHeight: '1.5' }}>
                                            {job.description}
                                        </p>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                            {typeof job.required_skills === 'string'
                                                ? job.required_skills.split(',').map((s, i) => (
                                                    <span key={i} className="badge badge-slate" style={{ fontSize: '0.75rem' }}>
                                                        {s.trim()}
                                                    </span>
                                                ))
                                                : null
                                            }
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* ── TAB 3: CANDIDATES ── */}
            {currentTab === 'candidates' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <div style={{ position: 'relative', width: '300px' }}>
                                <Icon name="search" size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                                <input
                                    type="text"
                                    className="input-control"
                                    placeholder="Search candidate name, email, or job..."
                                    value={filterQuery}
                                    onChange={(e) => setFilterQuery(e.target.value)}
                                    style={{ paddingLeft: '36px' }}
                                />
                            </div>
                            <select
                                className="input-control"
                                value={selectedRankJobId}
                                onChange={(e) => handleJobFilterForRankChange(e.target.value)}
                                style={{ width: 'auto', minWidth: '180px' }}
                                aria-label="Filter by job"
                            >
                                <option value="all">All Posted Jobs</option>
                                {jobs.map(j => (
                                    <option key={j.id} value={j.id}>{j.title}</option>
                                ))}
                            </select>
                            {(filterQuery || selectedRankJobId !== 'all') && (
                                <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => {
                                        setFilterQuery('');
                                        handleJobFilterForRankChange('all');
                                    }}
                                >
                                    Clear Filter
                                </button>
                            )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                            <button
                                type="button"
                                className={`btn btn-sm ${rankBySemantic ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={handleToggleRankBySemantic}
                                disabled={rankingLoading}
                                style={{
                                    borderColor: rankBySemantic ? 'var(--primary)' : 'var(--border-default)',
                                    boxShadow: rankBySemantic ? '0 0 14px rgba(112, 101, 240, 0.35)' : 'none'
                                }}
                            >
                                {rankingLoading ? (
                                    <>
                                        <span className="spinner" style={{ width: '13px', height: '13px' }} />
                                        <span>Ranking...</span>
                                    </>
                                ) : (
                                    <>
                                        <Icon name="sparkles" size={14} />
                                        <span>{rankBySemantic ? 'Ranked by Semantic Match ✓' : 'Rank by Semantic Match'}</span>
                                    </>
                                )}
                            </button>
                            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                                Ranked by embedding similarity between resume and job description
                            </span>
                        </div>
                    </div>

                    <div className="table-wrapper">
                        <table className="table-modern">
                            <thead>
                                <tr>
                                    <th>Candidate</th>
                                    <th>Role Applied</th>
                                    <th>Submission Date</th>
                                    <th>Status</th>
                                    <th>AI Score</th>
                                    <th>Semantic Match</th>
                                    <th style={{ textAlign: 'right' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredApps.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                                            No candidates found.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredApps.map(app => (
                                        <tr key={app.id}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <UserAvatar
                                                        src={app.candidate_photo}
                                                        name={app.candidate_name}
                                                        size={34}
                                                        ring={true}
                                                    />
                                                    <div>
                                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                                            {app.candidate_name}
                                                        </div>
                                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                            {app.candidate_email}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                                                    {app.job_title}
                                                </span>
                                            </td>
                                            <td style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
                                                {new Date(app.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </td>
                                            <td>
                                                <select
                                                    value={app.status}
                                                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                                    className={`status-pill-select status-${app.status}`}
                                                >
                                                    <option value="applied">Applied</option>
                                                    <option value="reviewed">Under Review</option>
                                                    <option value="interview">Interview</option>
                                                    <option value="accepted">Accepted</option>
                                                    <option value="rejected">Rejected</option>
                                                </select>
                                            </td>
                                            <td>
                                                <div 
                                                    style={{ cursor: 'pointer', display: 'inline-block' }}
                                                    onClick={() => handleOpenCandidateModal(app)}
                                                >
                                                    <AIScoreBadge score={app.ai_score} size={36} />
                                                </div>
                                            </td>
                                            <td>
                                                {renderSemanticBadge(app.semanticScore ?? app.semantic_score)}
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                    <button
                                                        className="btn btn-secondary btn-sm"
                                                        onClick={() => handleOpenCandidateModal(app)}
                                                    >
                                                        Evaluate
                                                    </button>
                                                    <button
                                                        className="btn btn-secondary btn-sm"
                                                        onClick={() => handleSemanticMatch(app)}
                                                        disabled={semanticLoadingId === app.id}
                                                        title="Compute local embedding similarity"
                                                    >
                                                        {semanticLoadingId === app.id ? (
                                                            <span className="spinner" style={{ width: '12px', height: '12px' }} />
                                                        ) : (
                                                            'Semantic Match'
                                                        )}
                                                    </button>
                                                    <button
                                                        className="btn btn-primary btn-sm"
                                                        onClick={() => handleAnalyzeCandidate(app)}
                                                        disabled={analyzingAppId === app.id}
                                                    >
                                                        {analyzingAppId === app.id ? (
                                                            <span className="spinner" style={{ width: '12px', height: '12px' }} />
                                                        ) : (
                                                            'AI Analyze'
                                                        )}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── TAB 4: PIPELINE KANBAN ── */}
            {currentTab === 'pipeline' && (
                <div className="kanban-board-container">
                    {[
                        { key: 'applied', label: 'Applied', color: 'sky' },
                        { key: 'reviewed', label: 'Under Review', color: 'amber' },
                        { key: 'interview', label: 'Interview Scheduled', color: 'indigo' },
                        { key: 'accepted', label: 'Accepted / Offer', color: 'emerald' },
                        { key: 'rejected', label: 'Archived / Rejected', color: 'coral' }
                    ].map(col => {
                        const colApps = allApplications.filter(a => a.status === col.key);
                        return (
                            <div key={col.key} className="kanban-column">
                                <div className="kanban-column-header">
                                    <span>{col.label}</span>
                                    <span className={`badge badge-${col.color}`}>{colApps.length}</span>
                                </div>
                                <div className="kanban-column-cards">
                                    {colApps.length === 0 ? (
                                        <div style={{ textAlign: 'center', padding: '24px 8px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                                            No candidates in this stage.
                                        </div>
                                    ) : (
                                        colApps.map(app => (
                                            <div 
                                                key={app.id} 
                                                className="kanban-card"
                                                onClick={() => handleOpenCandidateModal(app)}
                                            >
                                                <div className="kanban-card-top">
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                                        <UserAvatar src={app.candidate_photo} name={app.candidate_name} size={26} ring={false} />
                                                        <span className="kanban-candidate-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            {app.candidate_name}
                                                        </span>
                                                    </div>
                                                    <AIScoreBadge score={app.ai_score} size={28} />
                                                </div>
                                                <span className="kanban-job-name">{app.job_title}</span>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                                        {new Date(app.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                    </span>
                                                    <select
                                                        value={app.status}
                                                        onClick={(e) => e.stopPropagation()}
                                                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                                        className={`status-pill-select status-${app.status}`}
                                                        style={{ fontSize: '0.72rem', padding: '2px 6px' }}
                                                    >
                                                        <option value="applied">Applied</option>
                                                        <option value="reviewed">Reviewed</option>
                                                        <option value="interview">Interview</option>
                                                        <option value="accepted">Accepted</option>
                                                        <option value="rejected">Rejected</option>
                                                    </select>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ── TAB 5: ANALYTICS ── */}
            {currentTab === 'analytics' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div className="card">
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>Top In-Demand Required Skills</h3>
                        <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', marginBottom: '18px' }}>
                            Frequency of technical requirements across your posted vacancies
                        </p>
                        <div style={{ width: '100%', height: 260 }}>
                            <ResponsiveContainer>
                                <BarChart data={skillsHeatmapData}>
                                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                                    <XAxis dataKey="name" stroke="var(--text-muted)" />
                                    <YAxis stroke="var(--text-muted)" allowDecimals={false} />
                                    <Tooltip 
                                        contentStyle={{ backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-default)', borderRadius: '8px' }}
                                    />
                                    <Bar dataKey="count" fill="#7065F0" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {/* ── AI CANDIDATE INTELLIGENCE MODAL ── */}
            {activeCandidateApp && (
                <div className="modal-backdrop" onClick={() => setActiveCandidateApp(null)}>
                    <div className="modal-dialog ai-modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <div>
                                <h3 className="modal-title">AI Candidate Intelligence</h3>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                    Evaluation dossier for {activeCandidateApp.candidate_name}
                                </p>
                            </div>
                            <button className="btn-icon" onClick={() => setActiveCandidateApp(null)}>
                                <Icon name="close" size={18} />
                            </button>
                        </div>

                        <div className="modal-body" id="print-ai-dossier">
                            {/* Candidate Identity Tile */}
                            <div className="ai-eval-header-card">
                                <UserAvatar
                                    src={activeCandidateApp.candidate_photo}
                                    name={activeCandidateApp.candidate_name}
                                    size={64}
                                    ring={true}
                                />
                                <AIScoreBadge score={activeCandidateApp.ai_score} size={84} label={true} />
                                <div style={{ flex: 1 }}>
                                    <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        {activeCandidateApp.candidate_name}
                                    </h2>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                                        {activeCandidateApp.candidate_email} &bull; Applied for <strong style={{ color: 'var(--text-primary)' }}>{activeCandidateApp.job_title}</strong>
                                    </p>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                        <select
                                            value={activeCandidateApp.status}
                                            onChange={(e) => handleStatusChange(activeCandidateApp.id, e.target.value)}
                                            className={`status-pill-select status-${activeCandidateApp.status}`}
                                        >
                                            <option value="applied">Applied</option>
                                            <option value="reviewed">Under Review</option>
                                            <option value="interview">Interview</option>
                                            <option value="accepted">Accepted</option>
                                            <option value="rejected">Rejected</option>
                                        </select>
                                        {(activeCandidateApp.resume_url || activeCandidateApp.resume_path) && (
                                            <a 
                                                href={activeCandidateApp.resume_url
                                                    ? `${API_BASE_URL}/uploads/${activeCandidateApp.resume_url}`
                                                    : `${API_BASE_URL}/${activeCandidateApp.resume_path}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="btn btn-secondary btn-sm"
                                            >
                                                <Icon name="file-text" size={14} />
                                                <span>Original Resume</span>
                                            </a>
                                        )}
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Semantic Match:</span>
                                            {renderSemanticBadge(aiResult?.semanticScore ?? activeCandidateApp.semanticScore ?? activeCandidateApp.semantic_score)}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* If AI result is loaded */}
                            {aiResult ? (
                                <>
                                    {aiResult.summary && (
                                        <div className="ai-eval-quote">
                                            "{aiResult.summary}"
                                        </div>
                                    )}

                                    <div className="ai-columns-grid">
                                        <div className="ai-eval-box">
                                            <div className="ai-eval-box-title" style={{ color: 'var(--success)' }}>
                                                <Icon name="check" size={16} color="var(--success)" />
                                                <span>Verified Strengths</span>
                                            </div>
                                            <div className="ai-eval-list">
                                                {aiResult.strengths?.map((str, i) => (
                                                    <div key={i} className="ai-eval-item">
                                                        <span style={{ color: 'var(--success)' }}>✓</span>
                                                        <span>{str}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="ai-eval-box">
                                            <div className="ai-eval-box-title" style={{ color: 'var(--warning)' }}>
                                                <Icon name="clock" size={16} color="var(--warning)" />
                                                <span>Skill Gaps / Considerations</span>
                                            </div>
                                            <div className="ai-eval-list">
                                                {aiResult.gaps?.map((gap, i) => (
                                                    <div key={i} className="ai-eval-item">
                                                        <span style={{ color: 'var(--warning)' }}>⚠</span>
                                                        <span>{gap}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {aiResult.interviewQuestions && aiResult.interviewQuestions.length > 0 && (
                                        <div style={{ marginBottom: '20px' }}>
                                            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '12px' }}>
                                                Claude AI Suggested Interview Questions
                                            </h4>
                                            <div className="ai-questions-list">
                                                {aiResult.interviewQuestions.map((q, i) => (
                                                    <div key={i} className="ai-question-card">
                                                        <span className="ai-question-number">Q{i + 1}.</span>
                                                        {q}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div style={{ textAlign: 'center', padding: '30px 10px', background: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-md)', marginBottom: '20px' }}>
                                    <Icon name="sparkles" size={32} color="var(--primary)" style={{ marginBottom: '8px' }} />
                                    <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Run Claude AI Evaluation</h4>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '400px', margin: '4px auto 16px' }}>
                                        Extract structured match score, verified strengths, skill alignment gaps, and tailor-made interview questions from the candidate's resume.
                                    </p>
                                    <button 
                                        className="btn btn-primary"
                                        onClick={() => handleAnalyzeCandidate(activeCandidateApp)}
                                        disabled={analyzingAppId === activeCandidateApp.id}
                                    >
                                        {analyzingAppId === activeCandidateApp.id ? (
                                            <>
                                                <span className="spinner" />
                                                Analyzing with Claude AI...
                                            </>
                                        ) : (
                                            'Generate AI Evaluation Report'
                                        )}
                                    </button>
                                </div>
                            )}

                            {/* Propose Schedule Slots Toggle */}
                            {showScheduleForm ? (
                                <form onSubmit={handleProposeSchedule} className="scheduler-form-box">
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                                        <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Propose 3 Interview Slots</h4>
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowScheduleForm(false)}>
                                            Cancel
                                        </button>
                                    </div>
                                    <div className="scheduler-slots-grid">
                                        <div className="input-group">
                                            <label className="input-label">Slot 1</label>
                                            <input 
                                                type="datetime-local" 
                                                className="input-control" 
                                                required 
                                                value={slot1} 
                                                onChange={e => setSlot1(e.target.value)} 
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label className="input-label">Slot 2</label>
                                            <input 
                                                type="datetime-local" 
                                                className="input-control" 
                                                required 
                                                value={slot2} 
                                                onChange={e => setSlot2(e.target.value)} 
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label className="input-label">Slot 3</label>
                                            <input 
                                                type="datetime-local" 
                                                className="input-control" 
                                                required 
                                                value={slot3} 
                                                onChange={e => setSlot3(e.target.value)} 
                                            />
                                        </div>
                                    </div>
                                    <button 
                                        type="submit" 
                                        className="btn btn-primary"
                                        disabled={schedulingLoading}
                                    >
                                        {schedulingLoading ? 'Sending...' : 'Send Proposals to Candidate'}
                                    </button>
                                </form>
                            ) : (
                                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                                    <button 
                                        className="btn btn-secondary" 
                                        onClick={() => setShowScheduleForm(true)}
                                    >
                                        <Icon name="calendar" size={16} />
                                        <span>Propose Interview Schedule</span>
                                    </button>
                                    <button 
                                        className="btn btn-ghost" 
                                        onClick={handleExportPDF}
                                    >
                                        <Icon name="download" size={16} />
                                        <span>Export Dossier</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button className="btn btn-secondary" onClick={() => setActiveCandidateApp(null)}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── CREATE JOB MODAL ── */}
            {showCreateJobModal && (
                <div className="modal-backdrop" onClick={() => setShowCreateJobModal(false)}>
                    <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3 className="modal-title">Create New Job Opening</h3>
                            <button className="btn-icon" onClick={() => setShowCreateJobModal(false)}>
                                <Icon name="close" size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateJob}>
                            <div className="modal-body">
                                <div className="input-group">
                                    <label className="input-label">Job Title *</label>
                                    <input 
                                        type="text" 
                                        className="input-control" 
                                        required 
                                        placeholder="e.g. Senior Frontend Engineer"
                                        value={newJob.title}
                                        onChange={e => setNewJob({ ...newJob, title: e.target.value })}
                                    />
                                </div>

                                <div className="input-group">
                                    <label className="input-label">Location *</label>
                                    <input 
                                        type="text" 
                                        className="input-control" 
                                        required 
                                        placeholder="e.g. Remote, San Francisco, CA"
                                        value={newJob.location}
                                        onChange={e => setNewJob({ ...newJob, location: e.target.value })}
                                    />
                                </div>

                                <div className="input-group">
                                    <label className="input-label">Required Skills (comma separated) *</label>
                                    <input 
                                        type="text" 
                                        className="input-control" 
                                        required 
                                        placeholder="e.g. React, TypeScript, GraphQL, CSS"
                                        value={newJob.required_skills}
                                        onChange={e => setNewJob({ ...newJob, required_skills: e.target.value })}
                                    />
                                </div>

                                <div className="input-group">
                                    <label className="input-label">Job Description & Responsibilities *</label>
                                    <textarea 
                                        className="input-control" 
                                        required 
                                        rows={5}
                                        placeholder="Describe the role mission, key milestones, and day-to-day responsibilities..."
                                        value={newJob.description}
                                        onChange={e => setNewJob({ ...newJob, description: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowCreateJobModal(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={submittingJob}>
                                    {submittingJob ? (
                                        <>
                                            <span className="spinner" />
                                            Publishing...
                                        </>
                                    ) : (
                                        'Publish Opening'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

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

export default RecruiterDashboard;
