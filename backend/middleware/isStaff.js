const isStaff = (req, res, next) => {
    if (!req.user || req.user.role !== "staff") {
        return res.status(403).json({
            success: false,
            message: "Staff access required"
        });
    }

    next();
};

module.exports = isStaff;