const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");

const router = express.Router();

router.use(async (req, res, next) => {
    const token = req.cookies.authToken;

    if (!token) {
        return res.status(401).json({ message: "Please log in." });
    }

    let tokenData;
    try {
        tokenData = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({ message: "Please log in again." });
    }

    try {
        const user = await User.findById(tokenData.userId);
        if (!user || user.accountStatus !== "active") {
            return res.status(401).json({ message: "Please log in again." });
        }

        req.user = user;
        return next();
    } catch (error) {
        console.error("Could not check the logged-in chat user:", error.message);
        return res.status(500).json({ message: "Unable to check your login." });
    }
});

router.get("/users", async (req, res) => {
    try {
        const users = await User.find({
            _id: { $ne: req.user._id },
            accountStatus: "active"
        }).select("name role").sort({ name: 1 }).lean();

        return res.json({
            users: users.map((user) => ({
                id: String(user._id),
                name: user.name,
                role: user.role
            }))
        });
    } catch (error) {
        console.error("Could not load chat users:", error.message);
        return res.status(500).json({ message: "Unable to load users." });
    }
});

router.get("/conversations", async (req, res) => {
    try {
        const conversations = await Conversation.find({ participants: req.user._id })
            .sort({ updatedAt: -1 })
            .populate("participants", "name role")
            .lean();

        return res.json({ conversations });
    } catch (error) {
        console.error("Could not load conversations:", error.message);
        return res.status(500).json({ message: "Unable to load conversations." });
    }
});

router.post("/conversations", async (req, res) => {
    const { userId } = req.body;

    if (typeof userId !== "string" || !mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ message: "Choose a valid user." });
    }

    if (String(req.user._id) === userId) {
        return res.status(400).json({ message: "You cannot start a conversation with yourself." });
    }

    try {
        const otherUser = await User.findOne({ _id: userId, accountStatus: "active" });
        if (!otherUser) {
            return res.status(404).json({ message: "User not found." });
        }

        let conversation = await Conversation.findOne({
            participants: { $all: [req.user._id, otherUser._id], $size: 2 }
        }).populate("participants", "name role");

        if (!conversation) {
            conversation = await Conversation.create({
                participants: [req.user._id, otherUser._id]
            });
            await conversation.populate("participants", "name role");
        }

        return res.json({ conversation });
    } catch (error) {
        console.error("Could not open conversation:", error.message);
        return res.status(500).json({ message: "Unable to open this conversation." });
    }
});

router.get("/conversations/:conversationId/messages", async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.conversationId)) {
        return res.status(400).json({ message: "Invalid conversation." });
    }

    try {
        const conversation = await Conversation.exists({
            _id: req.params.conversationId,
            participants: req.user._id
        });

        if (!conversation) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        const messages = await Message.find({ conversation: req.params.conversationId })
            .sort({ createdAt: -1 })
            .limit(100)
            .populate("sender", "name")
            .lean();

        return res.json({ messages: messages.reverse() });
    } catch (error) {
        console.error("Could not load conversation messages:", error.message);
        return res.status(500).json({ message: "Unable to load messages." });
    }
});

module.exports = router;




