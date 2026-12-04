import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';
import './InterviewSimulator.css';

const API = `${API_BASE_URL}/api`;

const InterviewSimulator = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    // Flow state
    const [step, setStep] = useState('select'); // select | loading | interview | feedback | report
    const [appliedJobs, setAppliedJobs] = useState([]);
    const [selectedJobId, setSelectedJobId] = useState(null);
    const [loadingJobs, setLoadingJobs] = useState(true);

    // Interview state
    const [questions, setQuestions] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answer, setAnswer] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // Timer state
    const [timeLeft, setTimeLeft] = useState(120);
    const timerRef = useRef(null);

    // Results
    const [results, setResults] = useState([]); // { question, answer, evaluation }
    const [currentFeedback, setCurrentFeedback] = useState(null);

    // Auth header helper
    const authHeaders = useCallback(() => ({
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
    }), []);

    // ─── STEP 1: Fetch applied jobs ───
    useEffect(() => {
        const fetchAppliedJobs = async () => {
            try {
                const res = await fetch(`${API}/applications/mine`, { headers: authHeaders() });
                if (res.ok) {
                    const data = await res.json();
                    setAppliedJobs(data);
                }
            } catch (err) {
                console.error('Error fetching applications:', err);
            } finally {
                setLoadingJobs(false);
            }
        };
        fetchAppliedJobs();
    }, [authHeaders]);

    // ─── Timer logic ───
    const startTimer = useCallback(() => {
        setTimeLeft(120);
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timerRef.current);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    }, []);

    const stopTimer = useCallback(() => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => stopTimer();
    }, [stopTimer]);

    // Auto-submit when timer runs out
    useEffect(() => {
        if (timeLeft === 0 && step === 'interview') {
            handleSubmitAnswer();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [timeLeft]);

    // ─── Start Interview ───
    const handleStartInterview = async () => {
        setStep('loading');
        try {
            const res = await fetch(`${API}/interview/questions`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ jobId: selectedJobId })
            });
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
                setQuestions(data);
                setCurrentIndex(0);
                setResults([]);
                setAnswer('');
                setStep('interview');
                startTimer();
            } else {
                alert('Failed to generate questions. Please try again.');
                setStep('select');
            }
        } catch (err) {
            console.error('Error generating questions:', err);
            alert('Error connecting to server.');
            setStep('select');
        }
    };

    // ─── Submit Answer ───
    const handleSubmitAnswer = async () => {
        if (submitting) return;
        setSubmitting(true);
        stopTimer();

        const currentQ = questions[currentIndex];
        const candidateAnswer = answer.trim() || '(No answer provided)';

        try {
            const res = await fetch(`${API}/interview/evaluate`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({
                    question: currentQ.question,
                    answer: candidateAnswer
                })
            });
            const evaluation = await res.json();

            const result = {
                question: currentQ.question,
                type: currentQ.type,
                difficulty: currentQ.difficulty,
                answer: candidateAnswer,
                evaluation
            };

            setResults(prev => [...prev, result]);
            setCurrentFeedback(result);
            setStep('feedback');
        } catch (err) {
            console.error('Error evaluating answer:', err);
            const fallbackResult = {
                question: currentQ.question,
                type: currentQ.type,
                difficulty: currentQ.difficulty,
                answer: candidateAnswer,
                evaluation: {
                    score: 5,
                    strengths: ['Response submitted for evaluation'],
                    improvements: ['Try providing more detailed responses'],
                    overallFeedback: 'Unable to reach AI evaluator. Score estimated.'
                }
            };
            setResults(prev => [...prev, fallbackResult]);
            setCurrentFeedback(fallbackResult);
            setStep('feedback');
        } finally {
            setSubmitting(false);
        }
    };

    // ─── Skip Question ───
    const handleSkip = () => {
        stopTimer();
        const currentQ = questions[currentIndex];
        const result = {
            question: currentQ.question,
            type: currentQ.type,
            difficulty: currentQ.difficulty,
            answer: '(Skipped)',
            evaluation: {
                score: 0,
                strengths: [],
                improvements: ['This question was skipped — try answering it next time.'],
                overallFeedback: 'Question skipped.'
            }
        };
        setResults(prev => [...prev, result]);
        setCurrentFeedback(result);
        setStep('feedback');
    };

    // ─── Next Question or Final Report ───
    const handleNext = async () => {
        if (currentIndex + 1 >= questions.length) {
            setStep('report');
            try {
                const selectedApp = appliedJobs.find(a => a.job_id === selectedJobId);
                const computedAvg = results.length > 0
                    ? parseFloat((results.reduce((sum, r) => sum + (r.evaluation?.score || 0), 0) / results.length).toFixed(1))
                    : 0;
                await fetch(`${API}/interview/session`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({
                        jobId: selectedJobId,
                        jobTitle: selectedApp?.job_title || 'Mock Interview',
                        results,
                        overallScore: computedAvg
                    })
                });
            } catch (err) {
                console.error('Failed to persist interview session:', err);
            }
        } else {
            setCurrentIndex(prev => prev + 1);
            setAnswer('');
            setCurrentFeedback(null);
            setStep('interview');
            startTimer();
        }
    };

    // ─── Practice Again ───
    const handlePracticeAgain = () => {
        setStep('select');
        setSelectedJobId(null);
        setQuestions([]);
        setCurrentIndex(0);
        setResults([]);
        setAnswer('');
        setCurrentFeedback(null);
    };

    // ─── Helper: format time ───
    const formatTime = (s) => {
        const m = Math.floor(s / 60);
        const sec = s % 60;
        return `${m}:${sec.toString().padStart(2, '0')}`;
    };

    // ─── Helper: score color ───
    const getScoreColor = (score) => {
        if (score >= 8) return '#34D399';
        if (score >= 6) return '#60A5FA';
        if (score >= 4) return '#FBBF24';
        return '#F87171';
    };

    const getScoreDesc = (score) => {
        if (score >= 9) return 'Outstanding';
        if (score >= 8) return 'Excellent';
        if (score >= 7) return 'Very Good';
        if (score >= 6) return 'Good';
        if (score >= 5) return 'Average';
        if (score >= 4) return 'Below Average';
        return 'Needs Work';
    };

    // ─── Helper: timer color ───
    const getTimerColor = (t) => {
        if (t > 60) return '#6366F1';
        if (t > 30) return '#FBBF24';
        return '#EF4444';
    };

    // ─── SVG circle math ───
    const circleR = 42;
    const circleCirc = 2 * Math.PI * circleR;

    // ─── Average score calc ───
    const avgScore = results.length > 0
        ? parseFloat((results.reduce((sum, r) => sum + (r.evaluation?.score || 0), 0) / results.length).toFixed(1))
        : 0;

    // ═══════════════════════════════
    // RENDER
    // ═══════════════════════════════

    // ─── STEP 1: SELECT JOB ───
    if (step === 'select') {
        return (
            <div className="interview-simulator">
                <div className="is-container is-step-enter">
                    <div className="is-select-header">
                        <h1>🎯 AI Interview Simulator</h1>
                        <p>Practice interviews for your applied jobs with real-time AI feedback and scoring.</p>
                    </div>

                    {loadingJobs ? (
                        <div className="is-loading-container">
                            <div className="is-loading-spinner"></div>
                            <span className="is-loading-text">Loading your applications...</span>
                        </div>
                    ) : appliedJobs.length === 0 ? (
                        <div className="is-empty-state">
                            <div className="is-empty-icon">📋</div>
                            <h3>No Applications Yet</h3>
                            <p>Apply to jobs first, then come back to practice interviewing for them.</p>
                            <button className="is-start-btn" style={{ maxWidth: 280, margin: '0 auto' }} onClick={() => navigate('/jobs')}>
                                Browse Jobs →
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="is-jobs-grid">
                                {appliedJobs.map((app) => (
                                    <div
                                        key={app.id}
                                        className={`is-job-card ${selectedJobId === app.job_id ? 'selected' : ''}`}
                                        onClick={() => setSelectedJobId(app.job_id)}
                                    >
                                        <div className="is-job-title">{app.job_title}</div>
                                        <div className="is-job-meta">
                                            <span>📄 Applied {new Date(app.created_at).toLocaleDateString()}</span>
                                            <span className={`bg-badge ${app.status}`}>{app.status}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <button
                                className="is-start-btn"
                                disabled={!selectedJobId}
                                onClick={handleStartInterview}
                            >
                                🚀 Start Interview
                            </button>
                        </>
                    )}
                </div>
            </div>
        );
    }

    // ─── LOADING ───
    if (step === 'loading') {
        return (
            <div className="interview-simulator">
                <div className="is-container">
                    <div className="is-loading-container">
                        <div className="is-loading-spinner"></div>
                        <span className="is-loading-text">AI is generating interview questions...</span>
                        <span className="is-loading-text" style={{ fontSize: 13, color: '#6B7280' }}>
                            Analyzing job description and preparing tailored questions
                        </span>
                    </div>
                </div>
            </div>
        );
    }

    // ─── STEP 2: INTERVIEW ROOM ───
    if (step === 'interview') {
        const currentQ = questions[currentIndex];
        const progress = ((currentIndex) / questions.length) * 100;
        const timerOffset = circleCirc - (timeLeft / 120) * circleCirc;

        return (
            <div className="interview-simulator">
                <div className="is-container is-step-enter">
                    <div className="is-room">
                        {/* Header */}
                        <div className="is-room-header">
                            <h2>
                                <span className="is-live-dot"></span>
                                Interview in Progress
                            </h2>
                            <div className="is-question-counter">
                                Question {currentIndex + 1} of {questions.length}
                            </div>
                        </div>

                        {/* Progress */}
                        <div className="is-progress-bar">
                            <div className="is-progress-fill" style={{ width: `${progress}%` }}></div>
                        </div>

                        {/* Timer */}
                        <div className="is-timer-container">
                            <div className="is-timer">
                                <svg className="is-timer-svg" viewBox="0 0 100 100">
                                    <circle className="is-timer-track" cx="50" cy="50" r={circleR} />
                                    <circle
                                        className="is-timer-indicator"
                                        cx="50" cy="50" r={circleR}
                                        stroke={getTimerColor(timeLeft)}
                                        strokeDasharray={circleCirc}
                                        strokeDashoffset={timerOffset}
                                    />
                                </svg>
                                <div className="is-timer-text">{formatTime(timeLeft)}</div>
                            </div>
                        </div>

                        {/* Question Card */}
                        <div className="is-question-card">
                            <div className={`is-question-badge ${currentQ.difficulty}`}>
                                {currentQ.difficulty === 'easy' && '🟢'}
                                {currentQ.difficulty === 'medium' && '🟡'}
                                {currentQ.difficulty === 'hard' && '🔴'}
                                {currentQ.type} • {currentQ.difficulty}
                            </div>
                            <div className="is-question-text">{currentQ.question}</div>
                        </div>

                        {/* Answer */}
                        <div className="is-answer-area">
                            <textarea
                                className="is-answer-textarea"
                                placeholder="Type your answer here... Be specific and use examples when possible."
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                autoFocus
                            />
                            <div className="is-answer-actions">
                                <button
                                    className="is-submit-btn"
                                    onClick={handleSubmitAnswer}
                                    disabled={submitting || !answer.trim()}
                                >
                                    {submitting ? (
                                        <>
                                            <span className="spinner"></span>
                                            Evaluating...
                                        </>
                                    ) : (
                                        '✅ Submit Answer'
                                    )}
                                </button>
                                <button className="is-skip-btn" onClick={handleSkip} disabled={submitting}>
                                    Skip →
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ─── STEP 3: AI FEEDBACK ───
    if (step === 'feedback' && currentFeedback) {
        const { question, answer: candidateAnswer, evaluation } = currentFeedback;
        const score = evaluation.score || 0;
        const scoreOffset = circleCirc - (score / 10) * circleCirc;

        return (
            <div className="interview-simulator">
                <div className="is-container is-step-enter">
                    <div className="is-feedback">
                        <div className="is-feedback-header">
                            <h2>AI Evaluation</h2>
                        </div>

                        {/* Score Circle */}
                        <div className="is-score-circle-container">
                            <div className="is-score-circle">
                                <svg className="is-score-svg" viewBox="0 0 100 100">
                                    <circle className="is-score-track" cx="50" cy="50" r={circleR} />
                                    <circle
                                        className="is-score-indicator"
                                        cx="50" cy="50" r={circleR}
                                        stroke={getScoreColor(score)}
                                        strokeDasharray={circleCirc}
                                        strokeDashoffset={scoreOffset}
                                    />
                                </svg>
                                <div className="is-score-text">
                                    <span className="is-score-value">{score}</span>
                                    <span className="is-score-label">out of 10</span>
                                </div>
                            </div>
                        </div>

                        {/* Question Review */}
                        <div className="is-review-card">
                            <div className="is-review-label">Question</div>
                            <div className="is-review-text">{question}</div>
                        </div>

                        <div className="is-review-card">
                            <div className="is-review-label">Your Answer</div>
                            <div className="is-review-text">{candidateAnswer}</div>
                        </div>

                        {/* Strengths */}
                        {evaluation.strengths && evaluation.strengths.length > 0 && (
                            <div className="is-feedback-section">
                                <div className="is-feedback-section-title strengths">
                                    ✅ What Was Good
                                </div>
                                <ul className="is-feedback-list">
                                    {evaluation.strengths.map((s, i) => (
                                        <li key={i}>
                                            <span className="icon" style={{ color: '#34D399' }}>✓</span>
                                            {s}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Improvements */}
                        {evaluation.improvements && evaluation.improvements.length > 0 && (
                            <div className="is-feedback-section">
                                <div className="is-feedback-section-title improvements">
                                    💡 How to Improve
                                </div>
                                <ul className="is-feedback-list">
                                    {evaluation.improvements.map((imp, i) => (
                                        <li key={i}>
                                            <span className="icon" style={{ color: '#FBBF24' }}>→</span>
                                            {imp}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Overall Feedback */}
                        {evaluation.overallFeedback && (
                            <div className="is-overall-feedback">
                                💬 {evaluation.overallFeedback}
                            </div>
                        )}

                        {/* Next */}
                        <button className="is-next-btn" onClick={handleNext}>
                            {currentIndex + 1 >= questions.length ? '📊 View Final Report' : '➡️ Next Question'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ─── STEP 4: FINAL REPORT ───
    if (step === 'report') {
        const gaugeOffset = circleCirc - (avgScore / 10) * circleCirc;

        return (
            <div className="interview-simulator">
                <div className="is-container is-step-enter">
                    <div className="is-report">
                        <div className="is-report-header">
                            <h2>🏆 Interview Complete</h2>
                            <p>Here's your detailed performance breakdown</p>
                        </div>

                        {/* Final Score Gauge */}
                        <div className="is-final-gauge-container">
                            <div className="is-final-gauge">
                                <svg className="is-final-gauge-svg" viewBox="0 0 100 100">
                                    <circle className="is-final-gauge-track" cx="50" cy="50" r={circleR} />
                                    <circle
                                        className="is-final-gauge-indicator"
                                        cx="50" cy="50" r={circleR}
                                        stroke={getScoreColor(avgScore)}
                                        strokeDasharray={circleCirc}
                                        strokeDashoffset={gaugeOffset}
                                    />
                                </svg>
                                <div className="is-final-gauge-text">
                                    <span className="is-final-score-value">{avgScore}</span>
                                    <span className="is-final-score-label">/ 10</span>
                                    <span className="is-final-score-desc" style={{ color: getScoreColor(avgScore) }}>
                                        {getScoreDesc(avgScore)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Question Breakdown */}
                        <div className="is-breakdown">
                            <h3>Question Breakdown</h3>
                            {results.map((r, i) => {
                                const s = r.evaluation?.score || 0;
                                return (
                                    <div className="is-breakdown-card" key={i}>
                                        <div
                                            className="is-breakdown-number"
                                            style={{ background: getScoreColor(s) }}
                                        >
                                            {i + 1}
                                        </div>
                                        <div className="is-breakdown-content">
                                            <div className="is-breakdown-question">{r.question}</div>
                                            <div className="is-breakdown-score">
                                                <span
                                                    className="is-breakdown-badge"
                                                    style={{
                                                        background: `${getScoreColor(s)}20`,
                                                        color: getScoreColor(s)
                                                    }}
                                                >
                                                    Score: {s}/10
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Actions */}
                        <div className="is-report-actions">
                            <button className="is-start-btn" onClick={handlePracticeAgain}>
                                🔄 Practice Again
                            </button>
                            <button className="is-report-btn-secondary" onClick={() => navigate('/dashboard/candidate')}>
                                ← Back to Dashboard
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Fallback
    return (
        <div className="interview-simulator">
            <div className="is-container">
                <div className="is-loading-container">
                    <div className="is-loading-spinner"></div>
                </div>
            </div>
        </div>
    );
};

export default InterviewSimulator;
