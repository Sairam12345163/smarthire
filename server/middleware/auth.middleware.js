const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
    const authHeader = req.headers['authorization'];

    console.log('Auth header:', authHeader);

    if (!authHeader) {
        return res.status(401).json({
            message: 'No token, authorization denied'
        });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'No token, authorization denied'
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log('Decoded token:', decoded);
        req.user = decoded;
        next();
    } catch (err) {
        console.log('Token error:', err.message);
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ 
                message: 'Token expired, please login again' 
            });
        }
        return res.status(401).json({
            message: 'Token is not valid'
        });
    }
};