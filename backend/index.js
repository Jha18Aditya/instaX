require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const User = require("./models/User");
const Conversation = require("./models/Conversation");
const Message = require("./models/Message");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");
const postRoutes = require("./routes/posts");
const chatRoutes = require("./routes/chat");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        credentials: true
    }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));

const mongoUrl = process.env.MONGODB_URI;
const port = process.env.PORT || 5000;

if (!mongoUrl) {
    console.log("MONGODB_URI is missing");
    process.exit(1);
}

if (!process.env.JWT_SECRET) {
    console.log("JWT_SECRET is missing");
    process.exit(1);
}

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/chat", chatRoutes);

function getAuthToken(request) {
    const cookieHeader = request.headers.cookie || "";
    const authCookie = cookieHeader.split(";").map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith("authToken="));

    if (!authCookie) {
        return null;
    }

    try {
        return decodeURIComponent(authCookie.slice("authToken=".length));
    } catch (error) {
        return null;
    }
}

io.use(async (socket, next) => {
    const token = getAuthToken(socket.request);
    if (!token) {
        return next(new Error("Authentication required."));
    }

    try {
        const tokenData = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(tokenData.userId);

        if (!user || user.accountStatus !== "active") {
            return next(new Error("Authentication required."));
        }

        socket.data.userId = String(user._id);
        socket.data.userName = user.name;
        return next();
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return next(new Error("Authentication required."));
        }

        console.error("Could not authenticate chat connection:", error.message);
        return next(new Error("Unable to authenticate chat connection."));
    }
});

const onlineUsers = new Map();

io.on("connection", (socket) => {
    const userId = socket.data.userId;
    const socketCount = onlineUsers.get(userId) || 0;
    onlineUsers.set(userId, socketCount + 1);
    socket.join("user:" + userId);

    socket.emit("presence:onlineUsers", Array.from(onlineUsers.keys()));
    if (socketCount === 0) {
        socket.broadcast.emit("presence:userOnline", userId);
    }

    socket.on("chat:send", async (payload, acknowledge) => {
        const respond = typeof acknowledge === "function" ? acknowledge : () => {};
        const conversationId = payload && payload.conversationId;
        const content = typeof (payload && payload.content) === "string"
            ? payload.content.trim()
            : "";

        if (!mongoose.Types.ObjectId.isValid(conversationId) || !content || content.length > 2000) {
            return respond({ error: "Enter a message of up to 2000 characters." });
        }

        try {
            const conversation = await Conversation.findOne({
                _id: conversationId,
                participants: userId
            });

            if (!conversation) {
                return respond({ error: "Conversation not found." });
            }

            const message = await Message.create({
                conversation: conversation._id,
                sender: userId,
                content
            });
            conversation.latestMessage = {
                message: message._id,
                sender: userId,
                content: message.content,
                sentAt: message.createdAt
            };
            await conversation.save();

            const deliveredMessage = {
                _id: String(message._id),
                conversation: String(conversation._id),
                sender: { _id: userId, name: socket.data.userName },
                content: message.content,
                createdAt: message.createdAt
            };

            for (const participantId of conversation.participants) {
                io.to("user:" + String(participantId)).emit("chat:message", deliveredMessage);
            }
            return respond({ message: deliveredMessage });
        } catch (error) {
            console.error("Could not send chat message:", error.message);
            return respond({ error: "Unable to send your message." });
        }
    });

    socket.on("disconnect", () => {
        const remainingSockets = (onlineUsers.get(userId) || 1) - 1;
        if (remainingSockets > 0) {
            onlineUsers.set(userId, remainingSockets);
        } else {
            onlineUsers.delete(userId);
            socket.broadcast.emit("presence:userOffline", userId);
        }
    });
});

async function startServer() {
    try {
        await mongoose.connect(mongoUrl);
        console.log("Database connected");
        server.listen(port, function () {
            console.log("Server started on port " + port);
        });
    } catch (error) {
        console.error("Could not start server:", error.message);
        process.exit(1);
    }
}

startServer();
