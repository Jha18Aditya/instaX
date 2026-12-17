const mongoose = require("mongoose");

const latestMessageSchema = new mongoose.Schema({
    message: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Message"
    },
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    content: {
        type: String,
        trim: true
    },
    sentAt: Date
}, {
    _id: false
});

const conversationSchema = new mongoose.Schema({
    participants: {
        type: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }],
        required: true,
        validate: {
            validator: function (participants) {
                if (participants.length !== 2) {
                    return false
                }
                if (participants[0].equals(participants[1])) {
                    return false
                }
                return true
            },
            message: "A conversation needs two different users."
        }
    },
    latestMessage: {
        type: latestMessageSchema
    }
}, {
    timestamps: true
});

conversationSchema.index({ participants: 1, updatedAt: -1 });

const Conversation =
    mongoose.models.Conversation ||
    mongoose.model("Conversation", conversationSchema);

module.exports = Conversation;
