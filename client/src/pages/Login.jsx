import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
import './Auth.css';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const navigate = useNavigate();
    const { login } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const response = await api.post('/api/auth/login', { email, password });
            login(response.data);
            const { user } = response.data;

            if (user.role === 'recruiter') {
                navigate('/dashboard/recruiter');
            } else {
                navigate('/dashboard/candidate');
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
            setLoading(false);
        }
    };

    return (
        <div className="auth-split-layout">
            {/* Left Showcase Side */}
            <div className="auth-brand-side">
                <div className="auth-brand-header">
                    <Icon name="logo" size={32} />
                    <span className="auth-brand-title">SmartHire</span>
                    <span className="badge badge-indigo">AI Recruitment Platform</span>
                </div>

                <div className="auth-brand-content">
                    <h1 className="auth-brand-headline">
                        Next-generation intelligence for modern talent teams.
                    </h1>
                    <p className="auth-brand-description">
                        Streamline candidate matching, parse resumes with Claude AI, simulate realistic job interviews, and close talent 3x faster.
                    </p>

                    <div className="auth-features-list">
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon-box">
                                <Icon name="sparkles" size={18} />
                            </div>
                            <div>
                                <div className="auth-feature-text-title">Claude AI Resume Scoring</div>
                                <div className="auth-feature-text-desc">Deep semantic analysis from 0–100 with actionable strengths & skill-gap reports.</div>
                            </div>
                        </div>

                        <div className="auth-feature-item">
                            <div className="auth-feature-icon-box">
                                <Icon name="interview" size={18} />
                            </div>
                            <div>
                                <div className="auth-feature-text-title">Simulated Interview Chamber</div>
                                <div className="auth-feature-text-desc">Candidates practice role-specific technical questions with real-time AI feedback.</div>
                            </div>
                        </div>

                        <div className="auth-feature-item">
                            <div className="auth-feature-icon-box">
                                <Icon name="kanban" size={18} />
                            </div>
                            <div>
                                <div className="auth-feature-text-title">Applicant Pipeline Management</div>
                                <div className="auth-feature-text-desc">Track applicants smoothly from submission to scheduling and offer generation.</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="auth-brand-footer">
                    <span>© {new Date().getFullYear()} SmartHire Inc. Production Ready.</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--success)' }} />
                        Systems Operational
                    </span>
                </div>
            </div>

            {/* Right Form Side */}
            <div className="auth-form-side">
                <div className="auth-card">
                    <div className="auth-card-header">
                        <h2 className="auth-card-title">Welcome back.</h2>
                        <p className="auth-card-subtitle">Your next opportunity starts here.</p>
                    </div>

                    {error && (
                        <div className="auth-alert-banner" role="alert">
                            <Icon name="x" size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="input-group">
                            <label className="input-label" htmlFor="login-email">
                                Email Address
                            </label>
                            <input
                                id="login-email"
                                type="email"
                                className="input-control"
                                required
                                placeholder="name@company.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                            />
                        </div>

                        <div className="input-group">
                            <div className="input-label">
                                <label htmlFor="login-password">Password</label>
                            </div>
                            <div className="password-input-container">
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    className="input-control"
                                    required
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                    style={{ paddingRight: '40px' }}
                                />
                                <button
                                    type="button"
                                    className="password-toggle-btn"
                                    onClick={() => setShowPassword(!showPassword)}
                                    title={showPassword ? "Hide password" : "Show password"}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    <Icon name={showPassword ? "eye-off" : "eye"} size={17} />
                                </button>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '16px 0 24px 0' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    style={{ accentColor: 'var(--primary)', width: '15px', height: '15px' }}
                                />
                                Remember me for 30 days
                            </label>
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={loading}
                            style={{ width: '100%', padding: '12px' }}
                        >
                            {loading ? (
                                <>
                                    <span className="spinner" />
                                    Signing In...
                                </>
                            ) : (
                                'Sign In to SmartHire'
                            )}
                        </button>
                    </form>

                    <div className="auth-footer-nav">
                        Don't have an account yet?{' '}
                        <Link to="/register">Create an account</Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
