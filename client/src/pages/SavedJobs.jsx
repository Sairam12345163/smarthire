import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import JobCard from '../components/JobCard';
import Icon from '../components/Icons';
import './Jobs.css';

const SavedJobs = () => {
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchSavedJobs = async () => {
        try {
            const response = await api.get('/api/bookmarks/mine');
            setJobs(response.data);
        } catch (err) {
            setError('Failed to fetch saved jobs.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSavedJobs();
    }, []);

    const handleToggleBookmark = async (jobId) => {
        try {
            await api.post('/api/bookmarks/toggle', { jobId });
            setJobs(prev => prev.filter(job => job.id !== jobId));
        } catch (err) {
            console.error('Error toggling bookmark:', err);
        }
    };

    return (
        <div className="container" style={{ paddingTop: '32px', paddingBottom: '60px' }}>
            <div style={{ marginBottom: '28px' }}>
                <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
                    Saved Opportunities
                </h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    Positions you've bookmarked to review or apply for later.
                </p>
            </div>

            {error && (
                <div className="card" style={{ color: 'var(--error)', padding: '16px', marginBottom: '20px' }}>
                    {error}
                </div>
            )}

            {loading ? (
                <div className="job-grid">
                    {Array(3).fill().map((_, i) => (
                        <div key={i} className="card skeleton" style={{ height: '180px' }} />
                    ))}
                </div>
            ) : jobs.length > 0 ? (
                <div className="job-grid">
                    {jobs.map(job => (
                        <JobCard
                            key={job.id}
                            job={job}
                            isBookmarked={true}
                            onToggleBookmark={handleToggleBookmark}
                        />
                    ))}
                </div>
            ) : (
                <div className="card" style={{ textAlign: 'center', padding: '56px 20px' }}>
                    <Icon name="bookmark" size={44} color="var(--text-muted)" style={{ opacity: 0.4, marginBottom: '14px' }} />
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '6px' }}>
                        No saved jobs yet
                    </h3>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', maxWidth: '380px', margin: '0 auto 20px' }}>
                        Browse open roles and click the bookmark icon on any card to save it to this collection.
                    </p>
                    <button className="btn btn-primary" onClick={() => navigate('/jobs')}>
                        Explore Job Postings
                    </button>
                </div>
            )}
        </div>
    );
};

export default SavedJobs;
