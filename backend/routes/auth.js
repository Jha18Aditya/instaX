const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;
const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
};

function showUser(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
    };
}

router.post("/login", async (req, res) => {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
        return res.status(400).json({ message: "Enter your email and password." });
    }

    try {
        const user = await User.findOne({ email: email.trim().toLowerCase() })
            .select("+passwordHash");

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ message: "Email or password is incorrect." });
        }

        if (user.accountStatus !== "active") {
            return res.status(403).json({ message: "This account is suspended." });
        }

        const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: "1d" });
        res.cookie("authToken", token, cookieOptions);
        return res.json({ user: showUser(user) });
    } catch (error) {
        console.error("Login failed:", error.message);
        return res.status(500).json({ message: "Unable to log in. Please try again." });
    }
});

router.post("/signup", async (req, res) => {
    const { name, email, password } = req.body;

    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        !name.trim() ||
        !email.trim() ||
        password.length < 8
    ) {
        return res.status(400).json({
            message: "Enter your name and email, and use a password with at least 8 characters.",
        });
    }

    try {
        const user = await User.create({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            passwordHash: await bcrypt.hash(password, 10),
        });
        const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: "1d" });
        res.cookie("authToken", token, cookieOptions);
        return res.status(201).json({ user: showUser(user) });
    } catch (error) {
        if (error.code === 11000) {
            const field = error.keyPattern && error.keyPattern.name ? "name" : "email";
            return res.status(409).json({
                message: field === "name" ? "That name is already taken." : "An account with that email already exists.",
            });
        }

        console.error("Sign up failed:", error.message);
        return res.status(500).json({ message: "Unable to create your account. Please try again." });
    }
});

router.get("/me", async (req, res) => {
    const token = req.cookies.authToken;

    if (!token) {
        return res.status(401).json({ message: "Please log in." });
    }

    let userId;
    try {
        const tokenInfo = jwt.verify(token, JWT_SECRET);
        userId = tokenInfo.userId;
    } catch (error) {
        res.clearCookie("authToken", cookieOptions);
        return res.status(401).json({ message: "Please log in again." });
    }

    try {
        const user = await User.findById(userId);

        if (!user || user.accountStatus !== "active") {
            res.clearCookie("authToken", cookieOptions);
            return res.status(401).json({ message: "Please log in again." });
        }

        return res.json({ user: showUser(user) });
    } catch (error) {
        console.error("Could not check login:", error.message);
        return res.status(500).json({ message: "Unable to check your login." });
    }
});

router.post("/logout", (req, res) => {
    res.clearCookie("authToken", cookieOptions);
    res.json({ message: "Logged out." });
});

module.exports = router;
