import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
import './Auth.css';

const Register = () => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('candidate');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const [strength, setStrength] = useState({ score: 0, text: 'Too short', color: '#EF4444' });

    const navigate = useNavigate();
    const { login } = useAuth();

    useEffect(() => {
        if (!password) {
            setStrength({ score: 0, text: 'Too short', color: '#EF4444' });
            return;
        }

        let score = 0;
        if (password.length >= 8) score++;
        if (/[a-z]/.test(password)) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;

        let text = 'Weak';
        let color = '#EF4444';

        if (score >= 4) {
            text = 'Strong';
            color = '#10B981';
        } else if (score >= 2) {
            text = 'Medium';
            color = '#F59E0B';
        }

        setStrength({ score, text, color });
    }, [password]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const response = await api.post('/api/auth/register', { name, email, password, role });
            login(response.data);
            const { user } = response.data;

            if (user.role === 'recruiter') {
                navigate('/dashboard/recruiter');
            } else {
                navigate('/dashboard/candidate');
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Registration failed. Please check your details.');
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
                        Join the next evolution of intelligent hiring.
                    </h1>
                    <p className="auth-brand-description">
                        Whether you are an ambitious candidate seeking your next high-impact role or a talent team scaling world-class engineering teams, SmartHire gives you an unfair advantage.
                    </p>

                    <div className="auth-features-list">
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon-box">
                                <Icon name="users" size={18} />
                            </div>
                            <div>
                                <div className="auth-feature-text-title">For Candidates</div>
                                <div className="auth-feature-text-desc">Build ATS-optimized resumes with AI, practice live technical interviews, and receive transparent application status tracking.</div>
                            </div>
                        </div>

                        <div className="auth-feature-item">
                            <div className="auth-feature-icon-box">
                                <Icon name="briefcase" size={18} />
                            </div>
                            <div>
                                <div className="auth-feature-text-title">For Recruiters</div>
                                <div className="auth-feature-text-desc">Post jobs in seconds, receive candidate scorecards powered by Claude AI, and coordinate multi-slot interview proposals seamlessly.</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="auth-brand-footer">
                    <span>© {new Date().getFullYear()} SmartHire Inc. All rights reserved.</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--success)' }} />
                        Enterprise Grade Security
                    </span>
                </div>
            </div>

            {/* Right Form Side */}
            <div className="auth-form-side">
                <div className="auth-card">
                    <div className="auth-card-header">
                        <h2 className="auth-card-title">Create your account.</h2>
                        <p className="auth-card-subtitle">Get started with SmartHire in less than a minute.</p>
                    </div>

                    {error && (
                        <div className="auth-alert-banner" role="alert">
                            <Icon name="x" size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        {/* Role Selection Cards */}
                        <div className="input-group">
                            <label className="input-label">Select Account Type</label>
                            <div className="role-selector-grid">
                                <div 
                                    className={`role-selector-card ${role === 'candidate' ? 'selected' : ''}`}
                                    onClick={() => setRole('candidate')}
                                >
                                    <div className="role-card-header">
                                        <span className="role-card-title">Job Candidate</span>
                                        {role === 'candidate' && <Icon name="check" size={14} color="var(--primary)" />}
                                    </div>
                                    <span className="role-card-desc">Find jobs, build resumes, practice interviews</span>
                                </div>

                                <div 
                                    className={`role-selector-card ${role === 'recruiter' ? 'selected' : ''}`}
                                    onClick={() => setRole('recruiter')}
                                >
                                    <div className="role-card-header">
                                        <span className="role-card-title">Recruiter</span>
                                        {role === 'recruiter' && <Icon name="check" size={14} color="var(--primary)" />}
                                    </div>
                                    <span className="role-card-desc">Post jobs, evaluate talent, manage pipelines</span>
                                </div>
                            </div>
                        </div>

                        <div className="input-group">
                            <label className="input-label" htmlFor="register-name">Full Name</label>
                            <input
                                id="register-name"
                                type="text"
                                className="input-control"
                                required
                                placeholder="Alex Morgan"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoComplete="name"
                            />
                        </div>

                        <div className="input-group">
                            <label className="input-label" htmlFor="register-email">Work or Personal Email</label>
                            <input
                                id="register-email"
                                type="email"
                                className="input-control"
                                required
                                placeholder="name@domain.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                            />
                        </div>

                        <div className="input-group">
                            <label className="input-label" htmlFor="register-password">Password</label>
                            <div className="password-input-container">
                                <input
                                    id="register-password"
                                    type={showPassword ? 'text' : 'password'}
                                    className="input-control"
                                    required
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="new-password"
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

                            {password && (
                                <div className="password-meter">
                                    <div className="password-meter-bar">
                                        <div
                                            className="password-meter-fill"
                                            style={{
                                                width: `${(strength.score / 5) * 100}%`,
                                                backgroundColor: strength.color
                                            }}
                                        />
                                    </div>
                                    <span className="password-meter-text" style={{ color: strength.color }}>
                                        Password Strength: {strength.text}
                                    </span>
                                </div>
                            )}
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={loading}
                            style={{ width: '100%', padding: '12px', marginTop: '12px' }}
                        >
                            {loading ? (
                                <>
                                    <span className="spinner" />
                                    Creating Account...
                                </>
                            ) : (
                                `Register as ${role === 'recruiter' ? 'Recruiter' : 'Candidate'}`
                            )}
                        </button>
                    </form>

                    <div className="auth-footer-nav">
                        Already have an account?{' '}
                        <Link to="/login">Sign in here</Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Register;
