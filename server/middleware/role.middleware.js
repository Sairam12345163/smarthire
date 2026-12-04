module.exports = function (role) {
    return function (req, res, next) {
        if (!req.user) {
            return res.status(401).json({
                message: 'Not authenticated'
            });
        }

        console.log('User role:', req.user.role);
        console.log('Required role:', role);

        if (req.user.role !== role) {
            return res.status(403).json({
                message: 'Forbidden: Insufficient privileges'
            });
        }

        next();
    };
};