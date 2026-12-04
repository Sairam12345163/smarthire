import React, { useState, useRef, useEffect } from 'react';
import api from '../services/api';
import Icon from './Icons';
import './AvatarCropModal.css';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

export const validatePhotoFile = (file) => {
    if (!file) return 'No file selected.';
    if (!ALLOWED_TYPES.includes(file.type)) {
        return 'Please select a valid image file (JPEG, PNG, or WebP).';
    }
    if (file.size > MAX_SIZE_BYTES) {
        return 'Image size must be 2MB or less.';
    }
    return null;
};

const AvatarCropModal = ({ file, onClose, onSaved }) => {
    const [imageSrc, setImageSrc] = useState(null);
    const [imgDimensions, setImgDimensions] = useState({ width: 0, height: 0 });
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [dragging, setDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState(null);

    const imgRef = useRef(null);
    const PREVIEW_SIZE = 240;

    useEffect(() => {
        if (!file) return;
        const validationErr = validatePhotoFile(file);
        if (validationErr) {
            setError(validationErr);
            return;
        }
        setError(null);
        const reader = new FileReader();
        reader.onload = (e) => {
            setImageSrc(e.target.result);
            setZoom(1);
            setOffset({ x: 0, y: 0 });
        };
        reader.readAsDataURL(file);
    }, [file]);

    const handleImageLoad = (e) => {
        setImgDimensions({
            width: e.target.naturalWidth,
            height: e.target.naturalHeight
        });
    };

    const handleMouseDown = (e) => {
        e.preventDefault();
        setDragging(true);
        setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
    };

    const handleMouseMove = (e) => {
        if (!dragging) return;
        const maxShift = 100 * zoom;
        const nextX = Math.max(-maxShift, Math.min(maxShift, e.clientX - dragStart.x));
        const nextY = Math.max(-maxShift, Math.min(maxShift, e.clientY - dragStart.y));
        setOffset({ x: nextX, y: nextY });
    };

    const handleMouseUp = () => setDragging(false);

    const handleTouchStart = (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0];
        setDragging(true);
        setDragStart({ x: t.clientX - offset.x, y: t.clientY - offset.y });
    };

    const handleTouchMove = (e) => {
        if (!dragging || e.touches.length !== 1) return;
        const t = e.touches[0];
        const maxShift = 100 * zoom;
        const nextX = Math.max(-maxShift, Math.min(maxShift, t.clientX - dragStart.x));
        const nextY = Math.max(-maxShift, Math.min(maxShift, t.clientY - dragStart.y));
        setOffset({ x: nextX, y: nextY });
    };

    const generateCroppedBlob = () => {
        return new Promise((resolve, reject) => {
            const img = imgRef.current;
            if (!img || !imgDimensions.width) {
                reject(new Error('Image not ready'));
                return;
            }

            const canvasSize = 400;
            const canvas = document.createElement('canvas');
            canvas.width = canvasSize;
            canvas.height = canvasSize;
            const ctx = canvas.getContext('2d');

            // Fill background for transparent PNGs if exported as JPEG, or keep original format
            const outputMime = ALLOWED_TYPES.includes(file.type) ? file.type : 'image/jpeg';

            // Base scale so the shorter side fills the preview square
            const minSide = Math.min(imgDimensions.width, imgDimensions.height);
            const baseScale = canvasSize / minSide;
            const totalScale = baseScale * zoom;

            const drawWidth = imgDimensions.width * totalScale;
            const drawHeight = imgDimensions.height * totalScale;

            // Convert preview pixel offset to canvas pixel offset
            const ratio = canvasSize / PREVIEW_SIZE;
            const dx = (canvasSize - drawWidth) / 2 + offset.x * ratio;
            const dy = (canvasSize - drawHeight) / 2 + offset.y * ratio;

            // Circular clip
            ctx.beginPath();
            ctx.arc(canvasSize / 2, canvasSize / 2, canvasSize / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();

            ctx.drawImage(img, dx, dy, drawWidth, drawHeight);

            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        reject(new Error('Failed to crop image'));
                        return;
                    }
                    resolve({ blob, outputMime });
                },
                outputMime,
                0.92
            );
        });
    };

    const handleSave = async () => {
        setUploading(true);
        setError(null);
        try {
            const { blob, outputMime } = await generateCroppedBlob();
            const ext = outputMime === 'image/png' ? 'png' : outputMime === 'image/webp' ? 'webp' : 'jpg';
            const croppedFile = new File([blob], `avatar.${ext}`, { type: outputMime });

            if (croppedFile.size > MAX_SIZE_BYTES) {
                setError('Cropped image exceeds 2MB. Please choose a smaller image.');
                setUploading(false);
                return;
            }

            const formData = new FormData();
            formData.append('photo', croppedFile);

            const res = await api.post('/api/profile/photo', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (onSaved) {
                onSaved(res.data);
            }
            onClose();
        } catch (err) {
            console.error('Failed to upload profile photo:', err);
            setError(err.response?.data?.message || 'Failed to upload profile photo.');
        } finally {
            setUploading(false);
        }
    };

    if (!file) return null;

    // Compute display dimensions inside PREVIEW_SIZE
    const minDim = Math.min(imgDimensions.width || 1, imgDimensions.height || 1);
    const displayScale = (PREVIEW_SIZE / minDim) * zoom;
    const displayW = (imgDimensions.width || PREVIEW_SIZE) * displayScale;
    const displayH = (imgDimensions.height || PREVIEW_SIZE) * displayScale;

    return (
        <div
            className="modal-backdrop"
            onClick={onClose}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            <div className="modal-dialog avatar-crop-dialog" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div>
                        <h3 className="modal-title">Preview & Crop Photo</h3>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Drag to reposition and use the slider to zoom
                        </p>
                    </div>
                    <button className="btn-icon" onClick={onClose} aria-label="Close modal">
                        <Icon name="close" size={18} />
                    </button>
                </div>

                <div className="modal-body avatar-crop-body">
                    {error ? (
                        <div className="avatar-crop-error">
                            <Icon name="x" size={18} color="var(--error)" />
                            <span>{error}</span>
                        </div>
                    ) : (
                        <>
                            <div
                                className="avatar-crop-stage"
                                style={{ width: `${PREVIEW_SIZE}px`, height: `${PREVIEW_SIZE}px` }}
                                onMouseDown={handleMouseDown}
                                onTouchStart={handleTouchStart}
                                onTouchMove={handleTouchMove}
                                onTouchEnd={handleMouseUp}
                            >
                                <div className="avatar-crop-ring-border" />
                                {imageSrc && (
                                    <img
                                        ref={imgRef}
                                        src={imageSrc}
                                        alt="Crop preview"
                                        onLoad={handleImageLoad}
                                        draggable={false}
                                        style={{
                                            width: imgDimensions.width ? `${displayW}px` : '100%',
                                            height: imgDimensions.height ? `${displayH}px` : '100%',
                                            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`
                                        }}
                                    />
                                )}
                            </div>

                            <div className="avatar-crop-controls">
                                <span className="crop-zoom-label">Zoom</span>
                                <input
                                    type="range"
                                    min="1"
                                    max="3"
                                    step="0.05"
                                    value={zoom}
                                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                                    className="crop-zoom-slider"
                                />
                                <span className="crop-zoom-value">{zoom.toFixed(1)}x</span>
                            </div>

                            <p className="avatar-crop-hint">
                                Accepted: JPEG, PNG, WebP &bull; Max 2MB
                            </p>
                        </>
                    )}
                </div>

                <div className="modal-footer">
                    <button className="btn btn-ghost" onClick={onClose} disabled={uploading}>
                        Cancel
                    </button>
                    {!error && (
                        <button className="btn btn-primary" onClick={handleSave} disabled={uploading || !imageSrc}>
                            {uploading ? (
                                <>
                                    <span className="spinner" style={{ width: '14px', height: '14px' }} />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <Icon name="check" size={16} />
                                    <span>Save Photo</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AvatarCropModal;
