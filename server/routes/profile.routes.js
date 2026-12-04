const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const uploadProfilePhoto = require('../middleware/uploadProfile.middleware');
const {
    uploadPhoto,
    getMyProfile,
    updateProfile,
    changePassword,
    deleteAccount,
    recordProfileView,
    getRecentActivity
} = require('../controllers/profile.controller');

const handlePhotoUpload = (req, res, next) => {
    uploadProfilePhoto.single('photo')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ message: 'Image exceeds 2MB size limit.' });
            }
            return res.status(400).json({ message: err.message || 'Invalid image upload.' });
        }
        next();
    });
};

router.post('/photo', authMiddleware, handlePhotoUpload, uploadPhoto);
router.get('/me', authMiddleware, getMyProfile);
router.put('/update', authMiddleware, updateProfile);
router.put('/password', authMiddleware, changePassword);
router.delete('/me', authMiddleware, deleteAccount);
router.get('/activity', authMiddleware, getRecentActivity);
router.post('/view/:userId', authMiddleware, recordProfileView);

module.exports = router;
