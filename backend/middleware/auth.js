const jwt = require("jsonwebtoken");
const User = require("../models/user");

const authenticate = async (req, res, next) => {
    try {
        const header = req.header("Authorization");

        if (!header) {
            return res.status(401).json({
                success: false,
                message: "Please login first"
            });
        }

        const token = header.startsWith("Bearer ")
            ? header.slice(7)
            : header;

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = await User.findByPk(decoded.userId, {
            attributes: {
                exclude: ["password"]
            }
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        req.user = user;

        next();

    } catch (err) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};

module.exports = authenticate;