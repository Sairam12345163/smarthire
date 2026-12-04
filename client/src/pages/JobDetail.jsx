import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import Icon from '../components/Icons';
import './JobDetail.css';

const JobDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);

    const [coverLetter, setCoverLetter] = useState('');
    const [resume, setResume] = useState(null);
    const [appStatus, setAppStatus] = useState({ loading: false, success: false, error: null });
    const [parsedSkills, setParsedSkills] = useState([]);

    const [dragActive, setDragActive] = useState(false);
    const inputRef = useRef(null);
    const formRef = useRef(null);

    useEffect(() => {
        const fetchJob = async () => {
            try {
                const response = await api.get(`/api/jobs/${id}`);
                setJob(response.data);
            } catch (err) {
                setAppStatus(prev => ({ ...prev, error: 'Job position could not be found.' }));
            } finally {
                setLoading(false);
            }
        };
        fetchJob();
    }, [id]);

    const handleApply = async (e) => {
        e.preventDefault();
        setAppStatus({ loading: true, success: false, error: null });

        if (!resume) {
            setAppStatus({ loading: false, success: false, error: 'Please upload a PDF resume.' });
            return;
        }

        try {
            const formData = new FormData();
            formData.append('job_id', id);
            formData.append('cover_letter', coverLetter);
            formData.append('resume', resume);

            const res = await api.post('/api/applications', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.data && res.data.parsedSkills) {
                setParsedSkills(res.data.parsedSkills);
            }
            setAppStatus({ loading: false, success: true, error: null });

        } catch (err) {
            setAppStatus({
                loading: false,
                success: false,
                error: err.response?.data?.message || 'Failed to submit application. Please ensure you are logged in as a candidate.'
            });
        }
    };

    const handleDrag = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = function (e) {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setResume(e.dataTransfer.files[0]);
        }
    };

    const handleChange = function (e) {
        e.preventDefault();
        if (e.target.files && e.target.files[0]) {
            setResume(e.target.files[0]);
        }
    };

    const scrollToForm = () => {
        if (formRef.current) {
            formRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '120px 0', gap: '16px' }}>
                <div className="spinner" style={{ width: '32px', height: '32px', borderColor: 'var(--border-strong)', borderTopColor: 'var(--primary)' }} />
                <p style={{ color: 'var(--text-muted)' }}>Loading opening specifications...</p>
            </div>
        );
    }

    if (!job) {
        return (
            <div className="container" style={{ padding: '60px 0', textAlign: 'center' }}>
                <Icon name="x" size={40} color="var(--error)" style={{ marginBottom: '12px' }} />
                <h2>Job Posting Not Found</h2>
                <p style={{ color: 'var(--text-muted)', margin: '8px 0 20px' }}>The position you are looking for may have been filled or removed.</p>
                <button className="btn btn-primary" onClick={() => navigate('/jobs')}>
                    Back to All Openings
                </button>
            </div>
        );
    }

    const companyInitial = job.title ? job.title.charAt(0).toUpperCase() : "S";
    const salaryRange = job.salary || "$120,000 - $160,000";
    const skillsList = typeof job.required_skills === 'string'
        ? job.required_skills.split(',').map(s => s.trim()).filter(Boolean)
        : job.required_skills || [];

    return (
        <div className="container detail-layout">
            <div className="job-content-area">
                {/* Back button */}
                <button 
                    className="btn btn-ghost btn-sm" 
                    onClick={() => navigate(-1)}
                    style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
                >
                    <Icon name="arrow-left" size={16} />
                    <span>Back to Opportunities</span>
                </button>

                {/* Job Header */}
                <div className="job-detail-header">
                    <div className="job-header-top">
                        <div className="job-company-avatar">
                            {companyInitial}
                        </div>
                        <div style={{ flex: 1 }}>
                            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                                {job.title}
                            </h1>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {job.company || 'SmartHire Tech'}
                                </span>
                                <span>&bull;</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    <Icon name="map-pin" size={14} />
                                    {job.location}
                                </span>
                                <span>&bull;</span>
                                <span>Full-Time Role</span>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span className="badge badge-emerald" style={{ fontSize: '0.85rem', padding: '4px 12px' }}>
                                {salaryRange}
                            </span>
                            <span className="badge badge-indigo">
                                Verified Employer
                            </span>
                        </div>
                        <button className="btn btn-primary" onClick={scrollToForm}>
                            Apply for this Position
                        </button>
                    </div>
                </div>

                {/* Description Card */}
                <div className="job-detail-card">
                    <h2 className="job-detail-section-title">About the Position</h2>
                    <div className="job-detail-text">
                        {job.description.split('\n').map((paragraph, i) => (
                            <p key={i}>{paragraph}</p>
                        ))}
                    </div>

                    {skillsList.length > 0 && (
                        <>
                            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '24px 0 12px', color: 'var(--text-primary)' }}>
                                Required Technical Competencies
                            </h3>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {skillsList.map((skill, idx) => (
                                    <span key={idx} className="badge badge-slate" style={{ fontSize: '0.825rem', padding: '4px 10px' }}>
                                        {skill}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}

                    <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '24px 0 12px', color: 'var(--text-primary)' }}>
                        Candidate Qualifications
                    </h3>
                    <ul style={{ paddingLeft: '20px', color: 'var(--text-secondary)', lineHeight: '1.8', fontSize: '0.925rem' }}>
                        <li>Relevant professional experience shipping robust software systems</li>
                        <li>High technical standard for code clarity, maintainability, and testing</li>
                        <li>Empathy for end users and ability to collaborate effectively in modern agile squads</li>
                        <li>Proactive problem-solving approach in autonomous, fast-moving environments</li>
                    </ul>
                </div>
            </div>

            {/* Sticky Application Form Card */}
            <div className="apply-sidebar-container" ref={formRef}>
                <div className="apply-form-card">
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                        Submit Application
                    </h3>
                    <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
                        Apply in seconds. Claude AI will match your profile directly with the hiring manager.
                    </p>

                    {appStatus.success ? (
                        <div style={{ textAlign: 'center', padding: '24px 0' }}>
                            <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--success-subtle)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                                <Icon name="check" size={24} />
                            </div>
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                                Application Submitted!
                            </h4>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                                The recruiter has received your application and resume.
                            </p>

                            {parsedSkills && parsedSkills.length > 0 && (
                                <div style={{ textAlign: 'left', background: 'var(--bg-surface-elevated)', borderRadius: 'var(--radius-md)', padding: '12px', marginBottom: '16px' }}>
                                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '8px' }}>
                                        Extracted Skills from Resume
                                    </span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                        {parsedSkills.map((sk, idx) => (
                                            <span key={idx} className="badge badge-indigo">
                                                {sk}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <button className="btn btn-secondary" onClick={() => navigate('/dashboard/candidate')} style={{ width: '100%' }}>
                                View Application in Tracker
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleApply}>
                            {appStatus.error && (
                                <div className="auth-alert-banner" style={{ marginBottom: '16px' }}>
                                    <Icon name="x" size={16} />
                                    <span>{appStatus.error}</span>
                                </div>
                            )}

                            <div className="input-group">
                                <label className="input-label">Cover Letter / Note</label>
                                <textarea
                                    className="input-control"
                                    rows={4}
                                    placeholder="Introduce yourself and explain why you're a great fit for this position..."
                                    value={coverLetter}
                                    onChange={e => setCoverLetter(e.target.value)}
                                />
                            </div>

                            <div className="input-group">
                                <label className="input-label">Resume (PDF format required) *</label>
                                <div
                                    className={`drag-drop-zone ${dragActive ? "drag-active" : ""} ${resume ? "file-selected" : ""}`}
                                    onDragEnter={handleDrag}
                                    onDragLeave={handleDrag}
                                    onDragOver={handleDrag}
                                    onDrop={handleDrop}
                                    onClick={() => inputRef.current.click()}
                                >
                                    <input
                                        ref={inputRef}
                                        type="file"
                                        accept=".pdf,application/pdf"
                                        onChange={handleChange}
                                        style={{ display: 'none' }}
                                        required={!resume}
                                    />
                                    {resume ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                                            <Icon name="check" size={24} color="var(--success)" />
                                            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--success)' }}>
                                                {resume.name}
                                            </span>
                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                                Click or drop to replace
                                            </span>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                            <Icon name="file-text" size={28} color="var(--primary)" />
                                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                                Drop resume here or <strong style={{ color: 'var(--primary)' }}>browse</strong>
                                            </span>
                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                                PDF up to 10MB
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={appStatus.loading}
                                style={{ width: '100%', padding: '12px', marginTop: '16px' }}
                            >
                                {appStatus.loading ? (
                                    <>
                                        <span className="spinner" />
                                        Submitting Application...
                                    </>
                                ) : (
                                    'Submit Application'
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default JobDetail;
