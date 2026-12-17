const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const User = require("../models/User");

const router = express.Router();

router.param("userId", (req, res, next, userId) => {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ message: "Invalid user." });
    }

    return next();
});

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

        if (user.role !== "admin") {
            return res.status(403).json({ message: "Admin access is required." });
        }

        req.user = user;
        return next();
    } catch (error) {
        console.error("Could not check the admin user:", error.message);
        return res.status(500).json({ message: "Unable to check your login." });
    }
});

router.get("/overview", async (req, res) => {
    try {
        const [totalUsers, activeUsers, suspendedUsers, totalPosts, totalComments, likeCounts, users, postCounts] =
            await Promise.all([
                User.countDocuments(),
                User.countDocuments({ accountStatus: "active" }),
                User.countDocuments({ accountStatus: "suspended" }),
                Post.countDocuments(),
                Comment.countDocuments(),
                Post.aggregate([{ $group: { _id: null, total: { $sum: { $size: "$likes" } } } }]),
                User.find().select("name email role accountStatus createdAt").sort({ createdAt: -1 }).lean(),
                Post.aggregate([
                    { $group: { _id: "$author", count: { $sum: 1 } } },
                ]),
            ]);

        const postsByUser = new Map(postCounts.map(({ _id, count }) => [String(_id), count]));
        const listedUsers = users.map((user) => ({
            ...user,
            postCount: postsByUser.get(String(user._id)) || 0,
        }));

        return res.json({
            stats: {
                totalUsers,
                activeUsers,
                suspendedUsers,
                totalPosts,
                totalComments,
                totalLikes: likeCounts[0] ? likeCounts[0].total : 0,
            },
            users: listedUsers,
        });
    } catch (error) {
        console.error("Could not load the admin overview:", error.message);
        return res.status(500).json({ message: "Unable to load the admin dashboard." });
    }
});

router.get("/posts", async (req, res) => {
    try {
        const posts = await Post.find()
            .sort({ createdAt: -1 })
            .populate("author", "name email");

        return res.json({ posts });
    } catch (error) {
        console.error("Could not load posts for the admin:", error.message);
        return res.status(500).json({ message: "Unable to load posts." });
    }
});

router.patch("/users/:userId/status", async (req, res) => {
    const { accountStatus } = req.body;
    if (accountStatus !== "active" && accountStatus !== "suspended") {
        return res.status(400).json({ message: "Choose active or suspended status." });
    }

    try {
        const user = await User.findById(req.params.userId);

        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        if (user.role === "admin") {
            return res.status(403).json({ message: "Admin accounts cannot be suspended here." });
        }

        user.accountStatus = accountStatus;
        await user.save();

        return res.json({
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                accountStatus: user.accountStatus,
            },
        });
    } catch (error) {
        console.error("Could not update user status:", error.message);
        return res.status(500).json({ message: "Unable to update the user's status." });
    }
});

router.delete("/users/:userId", async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);

        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        if (user.role === "admin" || String(user._id) === String(req.user._id)) {
            return res.status(403).json({ message: "Admin accounts cannot be deleted here." });
        }

        const posts = await Post.find({ author: user._id }).select("_id");
        const postIds = posts.map((post) => post._id);

        await Comment.deleteMany({
            $or: [{ author: user._id }, { post: { $in: postIds } }],
        });
        await Post.deleteMany({ author: user._id });
        await Post.updateMany({}, { $pull: { likes: user._id } });
        await user.deleteOne();

        return res.json({ message: "User and their content were deleted." });
    } catch (error) {
        console.error("Could not delete user:", error.message);
        return res.status(500).json({ message: "Unable to delete the user." });
    }
});

module.exports = router;
