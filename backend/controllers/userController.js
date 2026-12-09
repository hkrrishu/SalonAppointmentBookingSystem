const User = require("../models/user");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");


exports.signup = async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;

        if (
            ![name, email, phone, password].every(
                value => typeof value === "string" && value.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (password.length < 8 || Buffer.byteLength(password) > 72) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters and at most 72 bytes"
            });
        }

        const existingUser = await User.findOne({
            where: {
                [Op.or]: [
                    { email: email.trim().toLowerCase() },
                    { phone: phone.trim() }
                ]
            }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email or phone already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            password: hashedPassword,
            role: "customer"
        });

        return res.status(201).json({
            success: true,
            message: "Account created successfully",
            userId: user.id
        });

    } catch (err) {
        console.log(err);

        const status =
            err.name === "SequelizeUniqueConstraintError" ? 409 :
            err.name === "SequelizeValidationError" ? 400 : 500;

        return res.status(status).json({
            success: false,
            message: "Unable to create account"
        });
    }
};


exports.login = async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (
            typeof identifier !== "string" ||
            typeof password !== "string" ||
            !identifier.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email or phone and password are required"
            });
        }

        const user = await User.findOne({
            where: identifier.includes("@")
                ? { email: identifier.trim().toLowerCase() }
                : { phone: identifier.trim() }
        });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid login credentials"
            });
        }

        const token = jwt.sign(
            { userId: user.id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token: token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (err) {
        console.log(err);

        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
};


exports.getProfile = async (req, res) => {
    return res.status(200).json({
        success: true,
        user: req.user
    });
};


exports.updateProfile = async (req, res) => {
    try {
        const { name, email, phone, preferences } = req.body;

        const updates = {};

        for (const [key, value] of Object.entries({ name, email, phone })) {
            if (value !== undefined) {
                if (typeof value !== "string" || !value.trim()) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid ${key}`
                    });
                }

                updates[key] = value.trim();
            }
        }

        if (updates.email) {
            updates.email = updates.email.toLowerCase();
        }

        if (preferences !== undefined) {
            if (preferences !== null && typeof preferences !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid preferences"
                });
            }

            updates.preferences = preferences;
        }

        await req.user.update(updates);

        const user = await User.findByPk(req.user.id, {
            attributes: {
                exclude: ["password"]
            }
        });

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: user
        });

    } catch (err) {
        console.log(err);

        const status =
            err.name === "SequelizeUniqueConstraintError" ? 409 :
            err.name === "SequelizeValidationError" ? 400 : 500;

        return res.status(status).json({
            success: false,
            message: "Unable to update profile"
        });
    }
};