import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import JobCard from '../components/JobCard';
import Icon from '../components/Icons';
import './Jobs.css';

const JobListings = () => {
    const { user } = useAuth();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // Search & Filter
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');

    // Bookmarks list
    const [bookmarkedIds, setBookmarkedIds] = useState([]);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const jobsPerPage = 6;

    useEffect(() => {
        const fetchJobs = async () => {
            try {
                const response = await api.get('/api/jobs');
                setJobs(response.data);
            } catch (err) {
                console.error('Jobs error:', err.message, err.response?.status, err.config?.url);
                setError('Failed to load job listings.');
            } finally {
                setLoading(false);
            }
        };

        const fetchBookmarks = async () => {
            if (user && user.role === 'candidate') {
                try {
                    const res = await api.get('/api/bookmarks/statuses');
                    setBookmarkedIds(res.data);
                } catch (err) {
                    console.error('Error fetching bookmark statuses:', err);
                }
            }
        };

        fetchJobs();
        fetchBookmarks();
    }, [user]);

    const handleToggleBookmark = async (jobId) => {
        try {
            const res = await api.post('/api/bookmarks/toggle', { jobId });
            if (res.data.bookmarked) {
                setBookmarkedIds(prev => [...prev, jobId]);
            } else {
                setBookmarkedIds(prev => prev.filter(id => id !== jobId));
            }
        } catch (err) {
            console.error('Error toggling bookmark:', err);
        }
    };

    const categories = ['All', 'Technology', 'Design', 'Marketing', 'Finance'];

    const filteredJobs = jobs.filter(job => {
        const matchesSearch = 
            job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            job.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (job.company && job.company.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (typeof job.required_skills === 'string' && job.required_skills.toLowerCase().includes(searchTerm.toLowerCase()));
            
        const matchesCategory = selectedCategory === 'All' || 
            (job.category && job.category.toLowerCase() === selectedCategory.toLowerCase()) ||
            (job.title && job.title.toLowerCase().includes(selectedCategory.toLowerCase()));

        return matchesSearch && matchesCategory;
    });

    const indexOfLastJob = currentPage * jobsPerPage;
    const indexOfFirstJob = indexOfLastJob - jobsPerPage;
    const currentJobs = filteredJobs.slice(indexOfFirstJob, indexOfLastJob);
    const totalPages = Math.ceil(filteredJobs.length / jobsPerPage);

    return (
        <div>
            {/* Hero Section */}
            <section className="jobs-hero-section">
                <div className="container">
                    <span className="jobs-hero-badge">
                        <Icon name="sparkles" size={14} />
                        Intelligent AI Job Discovery
                    </span>
                    <h1 className="jobs-hero-title">
                        Discover Your Next Opportunity.
                    </h1>
                    <p className="jobs-hero-subtitle">
                        Explore verified engineering, product, and leadership roles at forward-thinking companies. Powered by Claude AI semantic matching.
                    </p>

                    {/* Search Bar */}
                    <div className="jobs-search-bar">
                        <Icon name="search" size={18} className="jobs-search-icon" />
                        <input
                            type="text"
                            className="jobs-search-input"
                            placeholder="Search by job title, technologies (React, Node, Python), or location..."
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                        {searchTerm && (
                            <button className="jobs-clear-search" onClick={() => setSearchTerm('')} title="Clear search">
                                <Icon name="close" size={16} />
                            </button>
                        )}
                    </div>

                    {/* Quick Stats */}
                    <div className="jobs-hero-stats">
                        <div className="jobs-hero-stat-item">
                            <span className="jobs-hero-stat-num">10,000+</span>
                            <span className="jobs-hero-stat-lbl">Verified Postings</span>
                        </div>
                        <div className="jobs-hero-stat-item">
                            <span className="jobs-hero-stat-num">5,000+</span>
                            <span className="jobs-hero-stat-lbl">Top Companies</span>
                        </div>
                        <div className="jobs-hero-stat-item">
                            <span className="jobs-hero-stat-num">98%</span>
                            <span className="jobs-hero-stat-lbl">Match Accuracy</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Content Area */}
            <div className="container" style={{ paddingTop: '20px' }}>
                {/* Horizontal Category Filters */}
                <div className="category-filter-row">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            className={`category-filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                            onClick={() => { setSelectedCategory(cat); setCurrentPage(1); }}
                        >
                            {cat}
                        </button>
                    ))}
                    <span style={{ marginLeft: 'auto', fontSize: '0.825rem', color: 'var(--text-muted)' }}>
                        {loading ? 'Finding opportunities...' : `${filteredJobs.length} opportunities`}
                    </span>
                </div>

                {error && (
                    <div className="card" style={{ color: 'var(--error)', padding: '16px', marginBottom: '20px' }}>
                        {error}
                    </div>
                )}

                {/* Grid */}
                <div className="job-grid">
                    {loading ? (
                        Array(6).fill().map((_, i) => (
                            <div key={i} className="card skeleton" style={{ height: '180px' }} />
                        ))
                    ) : currentJobs.length > 0 ? (
                        currentJobs.map(job => (
                            <JobCard 
                                key={job.id} 
                                job={job} 
                                isBookmarked={bookmarkedIds.includes(job.id)}
                                onToggleBookmark={handleToggleBookmark}
                            />
                        ))
                    ) : (
                        <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 16px' }}>
                            <Icon name="search" size={36} color="var(--text-muted)" style={{ opacity: 0.5, marginBottom: '12px' }} />
                            <h3 style={{ fontSize: '1.1rem', marginBottom: '4px' }}>No openings match your search</h3>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Try adjusting your keywords or category filters.</p>
                            {searchTerm && (
                                <button className="btn btn-secondary btn-sm" onClick={() => setSearchTerm('')} style={{ marginTop: '12px' }}>
                                    Clear Search
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="pagination-row">
                        <button
                            className="pagination-btn"
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            title="Previous page"
                        >
                            <Icon name="chevron-left" size={16} />
                        </button>
                        {Array.from({ length: totalPages }, (_, idx) => (
                            <button
                                key={idx}
                                className={`pagination-btn ${currentPage === idx + 1 ? 'active' : ''}`}
                                onClick={() => setCurrentPage(idx + 1)}
                            >
                                {idx + 1}
                            </button>
                        ))}
                        <button
                            className="pagination-btn"
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            title="Next page"
                        >
                            <Icon name="chevron-right" size={16} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default JobListings;
