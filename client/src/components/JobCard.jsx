import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icons';
import '../pages/Jobs.css';

const JobCard = ({ job, isBookmarked, onToggleBookmark }) => {
    const navigate = useNavigate();
    const { user } = useAuth();

    const getCompanyInitial = () => {
        if (job.company) return job.company.charAt(0).toUpperCase();
        if (job.title) return job.title.charAt(0).toUpperCase();
        return 'S';
    };

    const skillsList = typeof job.required_skills === 'string'
        ? job.required_skills.split(',').map(s => s.trim()).filter(Boolean)
        : job.required_skills || [];

    const handleBookmarkClick = (e) => {
        e.stopPropagation();
        if (onToggleBookmark) {
            onToggleBookmark(job.id);
        }
    };

    const postedTime = job.createdAt 
        ? new Date(job.createdAt).toLocaleDateString()
        : 'Active Opening';

    return (
        <div className="job-card" onClick={() => navigate(`/jobs/${job.id}`)}>
            <div>
                <div className="job-card-header">
                    <div className="job-card-logo">
                        {getCompanyInitial()}
                    </div>
                    <div className="job-card-info">
                        <h3 className="job-card-title">{job.title}</h3>
                        <div className="job-card-company">
                            <span>{job.company || 'SmartHire Tech'}</span>
                            <span>&bull;</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Icon name="map-pin" size={12} />
                                {job.location}
                            </span>
                        </div>
                    </div>

                    {user && user.role === 'candidate' && (
                        <button 
                            className={`bookmark-icon-btn ${isBookmarked ? 'bookmarked' : ''}`}
                            onClick={handleBookmarkClick}
                            title={isBookmarked ? "Remove Bookmark" : "Save Job Opening"}
                            aria-label={isBookmarked ? "Remove Bookmark" : "Save Job"}
                        >
                            <Icon name="bookmark" size={17} color={isBookmarked ? "var(--primary)" : "currentColor"} />
                        </button>
                    )}
                </div>

                <div className="job-card-chips" style={{ marginTop: '14px' }}>
                    {skillsList.slice(0, 3).map((skill, index) => (
                        <span key={index} className="job-card-chip">
                            {skill}
                        </span>
                    ))}
                    {skillsList.length > 3 && (
                        <span className="job-card-chip" style={{ color: 'var(--text-muted)' }}>
                            +{skillsList.length - 3}
                        </span>
                    )}
                </div>
            </div>

            <div className="job-card-footer">
                <span className="job-salary-text">
                    {job.salary || '$120,000 - $160,000'}
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {postedTime}
                </span>
            </div>
        </div>
    );
};

export default JobCard;
