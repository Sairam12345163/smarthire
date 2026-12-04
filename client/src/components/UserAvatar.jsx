import React, { useState, useEffect } from 'react';
import Icon from './Icons';
import { API_BASE_URL } from '../services/api';

const API_BASE = API_BASE_URL;

export const resolveAvatarUrl = (photoPath) => {
    if (!photoPath) return null;
    if (photoPath.startsWith('http://') || photoPath.startsWith('https://') || photoPath.startsWith('data:') || photoPath.startsWith('blob:')) {
        return photoPath;
    }
    const normalized = photoPath.startsWith('/') ? photoPath : `/${photoPath}`;
    return `${API_BASE}${normalized}`;
};

export const getInitials = (name) => {
    if (!name) return 'U';
    return name
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .substring(0, 2);
};

const UserAvatar = ({
    src,
    name,
    size = 34,
    ring = true,
    editable = false,
    onClick,
    title,
    className = '',
    style = {}
}) => {
    const [imgError, setImgError] = useState(false);
    const resolvedSrc = resolveAvatarUrl(src);

    useEffect(() => {
        setImgError(false);
    }, [src]);

    const fontSize = Math.max(11, Math.round(size * 0.36));
    const showImage = Boolean(resolvedSrc) && !imgError;

    return (
        <div
            onClick={onClick}
            title={title || (editable ? 'Click to upload profile photo' : name)}
            className={`sh-avatar-wrapper ${ring ? 'sh-avatar-ring' : ''} ${editable ? 'sh-avatar-editable' : ''} ${className}`}
            style={{
                width: `${size}px`,
                height: `${size}px`,
                minWidth: `${size}px`,
                minHeight: `${size}px`,
                borderRadius: '50%',
                padding: ring ? (size >= 80 ? '3px' : '2px') : 0,
                background: ring ? 'linear-gradient(135deg, #7065F0, #A855F7, #38BDF8)' : 'transparent',
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: onClick || editable ? 'pointer' : 'default',
                flexShrink: 0,
                transition: 'transform 160ms ease, box-shadow 160ms ease',
                ...style
            }}
        >
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    overflow: 'hidden',
                    background: 'linear-gradient(135deg, #7065F0, #9275FF)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: `${fontSize}px`,
                    border: ring ? '2px solid var(--bg-primary)' : 'none',
                    position: 'relative'
                }}
            >
                {showImage ? (
                    <img
                        src={resolvedSrc}
                        alt={name || 'Profile'}
                        onError={() => setImgError(true)}
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block'
                        }}
                    />
                ) : (
                    <span>{getInitials(name)}</span>
                )}

                {editable && (
                    <div className="sh-avatar-overlay">
                        <Icon name="camera" size={size >= 80 ? 26 : 14} color="#FFFFFF" />
                        {size >= 80 && <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>Change Photo</span>}
                    </div>
                )}
            </div>
        </div>
    );
};

export default UserAvatar;
