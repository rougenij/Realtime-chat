import mongoose from 'mongoose';

/**
 * @swagger
 * components:
 *   schemas:
 *     Message:
 *       type: object
 *       required:
 *         - chat
 *         - sender
 *         - content
 *       properties:
 *         _id:
 *           type: string
 *           description: Auto-generated MongoDB ID
 *         chat:
 *           type: string
 *           description: ID of the chat this message belongs to
 *         sender:
 *           type: string
 *           description: ID of the user who sent the message
 *         content:
 *           type: string
 *           description: Text content of the message
 *         contentType:
 *           type: string
 *           enum: [text, image, file, audio, video]
 *           description: Type of message content
 *         fileUrl:
 *           type: string
 *           description: URL to attached file (if message contains a file)
 *         fileName:
 *           type: string
 *           description: Name of the attached file
 *         fileSize:
 *           type: number
 *           description: Size of the attached file in bytes
 *         readBy:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of user IDs who have read this message
 *         reactions:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               emoji:
 *                 type: string
 *               user:
 *                 type: string
 *           description: Array of emoji reactions to this message
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Timestamp when message was created
 *       example:
 *         chat: '60d0fe4f5311236168a109cc'
 *         sender: '60d0fe4f5311236168a109ca'
 *         content: 'Hello, how are you?'
 *         contentType: 'text'
 *         readBy: ['60d0fe4f5311236168a109cb']
 *         reactions: [
 *           { emoji: '👍', user: '60d0fe4f5311236168a109cb' }
 *         ]
 */
const MessageSchema = new mongoose.Schema({
  chat: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chat',
    required: [true, 'Chat ID is required']
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender is required']
  },
  content: {
    type: String,
    trim: true,
    required: [true, 'Message content is required']
  },
  contentType: {
    type: String,
    enum: ['text', 'image', 'file', 'audio', 'video'],
    default: 'text'
  },
  fileUrl: {
    type: String
  },
  fileName: {
    type: String
  },
  fileSize: {
    type: Number
  },
  readBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  reactions: [{
    emoji: {
      type: String,
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  }],
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Create index for querying messages by chat
MessageSchema.index({ chat: 1, createdAt: -1 });

// Create text index for search functionality
MessageSchema.index({ content: 'text' });

// Virtual for checking if message is read by a specific user
MessageSchema.virtual('isReadBy').get(function(userId) {
  return this.readBy.some(id => id.toString() === userId.toString());
});

// Method to mark message as read by a user
MessageSchema.methods.markAsRead = function(userId) {
  if (!this.readBy.includes(userId)) {
    this.readBy.push(userId);
    return this.save();
  }
  return this;
};

// Method to add reaction to a message
MessageSchema.methods.addReaction = function(emoji, userId) {
  // Check if user already reacted with this emoji
  const existingReaction = this.reactions.find(
    reaction => reaction.user.toString() === userId.toString() && reaction.emoji === emoji
  );
  
  if (existingReaction) {
    return this;
  }
  
  this.reactions.push({ emoji, user: userId });
  return this.save();
};

// Method to remove reaction from a message
MessageSchema.methods.removeReaction = function(emoji, userId) {
  this.reactions = this.reactions.filter(
    reaction => !(reaction.user.toString() === userId.toString() && reaction.emoji === emoji)
  );
  return this.save();
};

export default mongoose.model('Message', MessageSchema);
