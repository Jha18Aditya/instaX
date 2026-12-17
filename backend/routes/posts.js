const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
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
        console.error("Could not check the logged-in user:", error.message);
        return res.status(500).json({ message: "Unable to check your login." });
    }
});

router.get("/", async (req, res) => {
    try {
        const posts = await Post.find()
            .sort({ createdAt: -1 })
            .populate("author", "name");

        return res.json({ posts });
    } catch (error) {
        console.error("Could not load posts:", error.message);
        return res.status(500).json({ message: "Unable to load posts." });
    }
});

router.get("/mine", async (req, res) => {
    try {
        const posts = await Post.find({ author: req.user._id })
            .sort({ createdAt: -1 })
            .populate("author", "name");

        return res.json({ posts });
    } catch (error) {
        console.error("Could not load your posts:", error.message);
        return res.status(500).json({ message: "Unable to load your posts." });
    }
});

router.post("/:postId/like", async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
        return res.status(400).json({ message: "Invalid post." });
    }

    try {
        const post = await Post.findById(req.params.postId);

        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }

        const alreadyLiked = post.likes.some((userId) => String(userId) === String(req.user._id));
        if (alreadyLiked) {
            post.likes.pull(req.user._id);
        } else {
            post.likes.push(req.user._id);
        }

        await post.save();
        return res.json({ liked: !alreadyLiked, likes: post.likes.length });
    } catch (error) {
        console.error("Could not like post:", error.message);
        return res.status(500).json({ message: "Unable to like the post." });
    }
});

router.get("/:postId/comments", async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
        return res.status(400).json({ message: "Invalid post." });
    }

    try {
        const post = await Post.exists({ _id: req.params.postId });
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }

        const comments = await Comment.find({ post: req.params.postId })
            .sort({ createdAt: 1 })
            .populate("author", "name");

        return res.json({ comments });
    } catch (error) {
        console.error("Could not load comments:", error.message);
        return res.status(500).json({ message: "Unable to load comments." });
    }
});

router.post("/:postId/comments", async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
        return res.status(400).json({ message: "Invalid post." });
    }

    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (!content || content.length > 500) {
        return res.status(400).json({ message: "Write a comment of up to 500 characters." });
    }

    try {
        const post = await Post.exists({ _id: req.params.postId });
        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }

        const comment = await Comment.create({
            post: req.params.postId,
            author: req.user._id,
            content,
        });
        await comment.populate("author", "name");

        return res.status(201).json({ comment });
    } catch (error) {
        console.error("Could not add comment:", error.message);
        return res.status(500).json({ message: "Unable to add your comment." });
    }
});

router.put("/:postId/comments/:commentId", async (req, res) => {
    if (
        !mongoose.Types.ObjectId.isValid(req.params.postId) ||
        !mongoose.Types.ObjectId.isValid(req.params.commentId)
    ) {
        return res.status(400).json({ message: "Invalid post or comment." });
    }

    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (!content || content.length > 500) {
        return res.status(400).json({ message: "Write a comment of up to 500 characters." });
    }

    try {
        const comment = await Comment.findOne({
            _id: req.params.commentId,
            post: req.params.postId,
        }).populate("author", "name");

        if (!comment) {
            return res.status(404).json({ message: "Comment not found." });
        }

        if (String(comment.author._id) !== String(req.user._id)) {
            return res.status(403).json({ message: "You can only edit your own comments." });
        }

        comment.content = content;
        await comment.save();

        return res.json({ comment });
    } catch (error) {
        console.error("Could not edit comment:", error.message);
        return res.status(500).json({ message: "Unable to edit your comment." });
    }
});

router.delete("/:postId/comments/:commentId", async (req, res) => {
    if (
        !mongoose.Types.ObjectId.isValid(req.params.postId) ||
        !mongoose.Types.ObjectId.isValid(req.params.commentId)
    ) {
        return res.status(400).json({ message: "Invalid post or comment." });
    }

    try {
        const comment = await Comment.findOne({
            _id: req.params.commentId,
            post: req.params.postId,
        });

        if (!comment) {
            return res.status(404).json({ message: "Comment not found." });
        }

        const isCommentOwner = String(comment.author) === String(req.user._id);
        const isPostOwner = await Post.exists({
            _id: req.params.postId,
            author: req.user._id,
        });

        if (!isCommentOwner && !isPostOwner) {
            return res.status(403).json({ message: "You cannot delete this comment." });
        }

        await comment.deleteOne();
        return res.json({ message: "Comment deleted." });
    } catch (error) {
        console.error("Could not delete comment:", error.message);
        return res.status(500).json({ message: "Unable to delete the comment." });
    }
});

router.post("/", async (req, res) => {
    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    const imageUrl = typeof req.body.imageUrl === "string" ? req.body.imageUrl.trim() : "";

    if (!content || content.length > 2000) {
        return res.status(400).json({ message: "Add a caption of up to 2000 characters." });
    }

    if (imageUrl.length > 2048) {
        return res.status(400).json({ message: "The image URL is too long." });
    }

    let parsedImageUrl;
    try {
        parsedImageUrl = new URL(imageUrl);
    } catch (error) {
        return res.status(400).json({ message: "Enter a valid image URL." });
    }

    if (parsedImageUrl.protocol !== "http:" && parsedImageUrl.protocol !== "https:") {
        return res.status(400).json({ message: "Image URLs must use HTTP or HTTPS." });
    }

    try {
        const post = await Post.create({
            author: req.user._id,
            content,
            imageUrl: parsedImageUrl.href,
        });
        await post.populate("author", "name");

        return res.status(201).json({ post });
    } catch (error) {
        console.error("Could not create post:", error.message);
        return res.status(500).json({ message: "Unable to create your post." });
    }
});

router.put("/:postId", async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
        return res.status(400).json({ message: "Invalid post." });
    }

    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    const imageUrl = typeof req.body.imageUrl === "string" ? req.body.imageUrl.trim() : "";

    if (!content || content.length > 2000) {
        return res.status(400).json({ message: "Add a caption of up to 2000 characters." });
    }

    if (imageUrl.length > 2048) {
        return res.status(400).json({ message: "The image URL is too long." });
    }

    let parsedImageUrl;
    try {
        parsedImageUrl = new URL(imageUrl);
    } catch (error) {
        return res.status(400).json({ message: "Enter a valid image URL." });
    }

    if (parsedImageUrl.protocol !== "http:" && parsedImageUrl.protocol !== "https:") {
        return res.status(400).json({ message: "Image URLs must use HTTP or HTTPS." });
    }

    try {
        const post = await Post.findById(req.params.postId)
            .populate("author", "name");

        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }

        const isOwner = String(post.author._id) === String(req.user._id);
        if (!isOwner && req.user.role !== "admin") {
            return res.status(403).json({ message: "You can only edit your own posts." });
        }

        post.content = content;
        post.imageUrl = parsedImageUrl.href;
        await post.save();

        return res.json({ post });
    } catch (error) {
        console.error("Could not edit post:", error.message);
        return res.status(500).json({ message: "Unable to edit the post." });
    }
});

router.delete("/:postId", async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.postId)) {
        return res.status(400).json({ message: "Invalid post." });
    }

    try {
        const postFilter = { _id: req.params.postId };
        if (req.user.role !== "admin") {
            postFilter.author = req.user._id;
        }

        const post = await Post.findOneAndDelete(postFilter);

        if (!post) {
            return res.status(404).json({ message: "Post not found or you cannot delete it." });
        }

        await Comment.deleteMany({ post: post._id });
        return res.json({ message: "Post deleted." });
    } catch (error) {
        console.error("Could not delete post:", error.message);
        return res.status(500).json({ message: "Unable to delete your post." });
    }
});

module.exports = router;
