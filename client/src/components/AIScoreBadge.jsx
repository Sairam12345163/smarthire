import React, { useState, useEffect } from 'react';

const AIScoreBadge = ({ score, size = 48, showConfetti = false, label = null }) => {
    const [animatedScore, setAnimatedScore] = useState(0);

    useEffect(() => {
        if (score === null || score === undefined) return;
        let start = 0;
        const end = parseInt(score, 10) || 0;
        if (start === end) {
            setAnimatedScore(end);
            return;
        }
        const duration = 800;
        const stepTime = Math.max(Math.floor(duration / Math.max(end, 1)), 15);
        const timer = setInterval(() => {
            start += Math.ceil(end / 20);
            if (start >= end) {
                setAnimatedScore(end);
                clearInterval(timer);
            } else {
                setAnimatedScore(start);
            }
        }, stepTime);
        return () => clearInterval(timer);
    }, [score]);

    if (score === null || score === undefined) {
        return (
            <span style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--text-muted)',
                fontSize: `${Math.max(size * 0.26, 11)}px`,
                padding: '4px 10px',
                borderRadius: 'var(--radius-full)',
                fontWeight: 600,
                border: '1px solid var(--border-subtle)'
            }}>
                Pending AI
            </span>
        );
    }

    let strokeColor = '#EF4444';
    let trackBg = 'rgba(239, 68, 68, 0.12)';
    let badgeText = 'Low Match';

    if (score >= 70) {
        strokeColor = '#10B981';
        trackBg = 'rgba(16, 185, 129, 0.12)';
        badgeText = 'Strong Match';
    } else if (score >= 40) {
        strokeColor = '#F59E0B';
        trackBg = 'rgba(245, 158, 11, 0.12)';
        badgeText = 'Moderate Match';
    }

    const strokeWidth = Math.max(size * 0.09, 3);
    const radius = (size - strokeWidth * 2) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (animatedScore / 100) * circumference;

    return (
        <div 
            style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '8px' 
            }}
            title={`AI Match Evaluation: ${score}% (${badgeText})`}
        >
            <div style={{
                position: 'relative',
                width: `${size}px`,
                height: `${size}px`,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
            }}>
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                    {/* Track Circle */}
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke={trackBg}
                        strokeWidth={strokeWidth}
                    />
                    {/* Progress Circle */}
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        transform={`rotate(-90 ${size / 2} ${size / 2})`}
                        style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
                    />
                </svg>
                <span style={{
                    position: 'absolute',
                    color: 'var(--text-primary)',
                    fontWeight: 700,
                    fontSize: `${Math.max(size * 0.28, 11)}px`,
                    fontVariantNumeric: 'tabular-nums'
                }}>
                    {animatedScore}
                </span>
            </div>

            {label && (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {animatedScore}% Match
                    </span>
                    <span style={{ fontSize: '0.72rem', color: strokeColor, fontWeight: 500 }}>
                        {badgeText}
                    </span>
                </div>
            )}
        </div>
    );
};

export default AIScoreBadge;