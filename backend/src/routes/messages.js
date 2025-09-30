import express from 'express';
import { body, validationResult } from 'express-validator';
import Message from '../models/Message.js';
import Chat from '../models/Chat.js';
import { protect } from '../middleware/auth.js';
import { ErrorResponse } from '../middleware/errorHandler.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const router = express.Router();

// Get directory name (ESM equivalent of __dirname)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    const uploadPath = path.join(__dirname, '../../', process.env.UPLOAD_PATH || 'uploads');
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    
    cb(null, uploadPath);
  },
  filename: function(req, file, cb) {
    // Create unique filename with original extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'file-' + uniqueSuffix + ext);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Accept all file types for now
  // You can add restrictions here if needed
  cb(null, true);
};

// Initialize multer upload
const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5000000 // 5MB default
  },
  fileFilter: fileFilter
});

/**
 * @swagger
 * /api/messages/{chatId}:
 *   get:
 *     summary: Get messages for a chat
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chatId
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Number of messages to return
 *       - in: query
 *         name: before
 *         schema:
 *           type: string
 *         description: Get messages before this message ID (for pagination)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search messages by content
 *     responses:
 *       200:
 *         description: List of messages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 count:
 *                   type: integer
 *                 hasMore:
 *                   type: boolean
 *                 messages:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Message'
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.get('/:chatId', protect, async (req, res, next) => {
  try {
    const chatId = req.params.chatId;
    const { limit = 50, before, search } = req.query;
    
    // Check if chat exists
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${chatId}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to access this chat', 401));
    }
    
    // Build query
    let query = {
      chat: chatId,
      isDeleted: false
    };
    
    // For pagination
    if (before) {
      const beforeMessage = await Message.findById(before);
      if (beforeMessage) {
        query.createdAt = { $lt: beforeMessage.createdAt };
      }
    }
    
    // For search
    if (search) {
      query.$text = { $search: search };
    }
    
    // Get messages
    const messages = await Message.find(query)
      .populate('sender', 'name avatar')
      .populate('readBy', 'name')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit) + 1); // Get one extra to check if there are more
    
    // Check if there are more messages
    const hasMore = messages.length > limit;
    
    // Remove the extra message if there are more
    if (hasMore) {
      messages.pop();
    }
    
    // Mark messages as read by current user
    const messageIds = messages.map(message => message._id);
    if (messageIds.length > 0) {
      await Message.updateMany(
        {
          _id: { $in: messageIds },
          readBy: { $ne: req.user.id }
        },
        {
          $addToSet: { readBy: req.user.id }
        }
      );
    }
    
    res.status(200).json({
      success: true,
      count: messages.length,
      hasMore,
      messages: messages.reverse() // Return in chronological order
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/messages/{chatId}:
 *   post:
 *     summary: Send a new message
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chatId
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *               contentType:
 *                 type: string
 *                 enum: [text, image, file, audio, video]
 *                 default: text
 *     responses:
 *       201:
 *         description: Message sent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.post(
  '/:chatId',
  [
    protect,
    body('content').notEmpty().withMessage('Message content is required')
  ],
  async (req, res, next) => {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      
      const chatId = req.params.chatId;
      const { content, contentType = 'text' } = req.body;
      
      // Check if chat exists
      const chat = await Chat.findById(chatId);
      if (!chat) {
        return next(new ErrorResponse(`Chat not found with id of ${chatId}`, 404));
      }
      
      // Check if user is a participant
      if (!chat.participants.includes(req.user.id)) {
        return next(new ErrorResponse('Not authorized to send message to this chat', 401));
      }
      
      // Create message
      const message = await Message.create({
        chat: chatId,
        sender: req.user.id,
        content,
        contentType,
        readBy: [req.user.id] // Mark as read by sender
      });
      
      // Populate sender info
      const populatedMessage = await Message.findById(message._id)
        .populate('sender', 'name avatar')
        .populate('readBy', 'name');
      
      // Update chat with last message
      await Chat.findByIdAndUpdate(chatId, {
        lastMessage: {
          text: content.substring(0, 50),
          sender: req.user.id,
          timestamp: Date.now()
        }
      });
      
      res.status(201).json({
        success: true,
        message: populatedMessage
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/messages/{chatId}/upload:
 *   post:
 *     summary: Upload a file and send as a message
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chatId
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               content:
 *                 type: string
 *                 description: Optional message text
 *     responses:
 *       201:
 *         description: File uploaded and message sent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: No file uploaded
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.post('/:chatId/upload', protect, upload.single('file'), async (req, res, next) => {
  try {
    const chatId = req.params.chatId;
    
    // Check if file was uploaded
    if (!req.file) {
      return next(new ErrorResponse('Please upload a file', 400));
    }
    
    // Check if chat exists
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${chatId}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to send message to this chat', 401));
    }
    
    // Determine content type based on file mimetype
    let contentType = 'file';
    if (req.file.mimetype.startsWith('image/')) {
      contentType = 'image';
    } else if (req.file.mimetype.startsWith('audio/')) {
      contentType = 'audio';
    } else if (req.file.mimetype.startsWith('video/')) {
      contentType = 'video';
    }
    
    // Create message with file
    const message = await Message.create({
      chat: chatId,
      sender: req.user.id,
      content: req.body.content || req.file.originalname,
      contentType,
      fileUrl: `/uploads/${req.file.filename}`,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      readBy: [req.user.id] // Mark as read by sender
    });
    
    // Populate sender info
    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'name avatar')
      .populate('readBy', 'name');
    
    // Update chat with last message
    await Chat.findByIdAndUpdate(chatId, {
      lastMessage: {
        text: `[${contentType.toUpperCase()}] ${req.file.originalname}`,
        sender: req.user.id,
        timestamp: Date.now()
      }
    });
    
    res.status(201).json({
      success: true,
      message: populatedMessage
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/messages/{id}/read:
 *   put:
 *     summary: Mark a message as read
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Message ID
 *     responses:
 *       200:
 *         description: Message marked as read
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   $ref: '#/components/schemas/Message'
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Message not found
 *       500:
 *         description: Server error
 */
router.put('/:id/read', protect, async (req, res, next) => {
  try {
    let message = await Message.findById(req.params.id);
    
    if (!message) {
      return next(new ErrorResponse(`Message not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is a participant in the chat
    const chat = await Chat.findById(message.chat);
    if (!chat || !chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to access this message', 401));
    }
    
    // Mark message as read
    if (!message.readBy.includes(req.user.id)) {
      message.readBy.push(req.user.id);
      await message.save();
    }
    
    // Populate message data
    message = await Message.findById(message._id)
      .populate('sender', 'name avatar')
      .populate('readBy', 'name');
    
    res.status(200).json({
      success: true,
      message
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/messages/{chatId}/read-all:
 *   put:
 *     summary: Mark all messages in a chat as read
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chatId
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *     responses:
 *       200:
 *         description: All messages marked as read
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 count:
 *                   type: integer
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.put('/:chatId/read-all', protect, async (req, res, next) => {
  try {
    const chatId = req.params.chatId;
    
    // Check if chat exists
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${chatId}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to access this chat', 401));
    }
    
    // Mark all messages as read
    const result = await Message.updateMany(
      {
        chat: chatId,
        readBy: { $ne: req.user.id }
      },
      {
        $addToSet: { readBy: req.user.id }
      }
    );
    
    res.status(200).json({
      success: true,
      count: result.nModified
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/messages/{id}/react:
 *   post:
 *     summary: Add a reaction to a message
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Message ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - emoji
 *             properties:
 *               emoji:
 *                 type: string
 *     responses:
 *       200:
 *         description: Reaction added
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   $ref: '#/components/schemas/Message'
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Message not found
 *       500:
 *         description: Server error
 */
router.post(
  '/:id/react',
  [
    protect,
    body('emoji').notEmpty().withMessage('Emoji is required')
  ],
  async (req, res, next) => {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      
      let message = await Message.findById(req.params.id);
      
      if (!message) {
        return next(new ErrorResponse(`Message not found with id of ${req.params.id}`, 404));
      }
      
      // Check if user is a participant in the chat
      const chat = await Chat.findById(message.chat);
      if (!chat || !chat.participants.includes(req.user.id)) {
        return next(new ErrorResponse('Not authorized to access this message', 401));
      }
      
      const { emoji } = req.body;
      
      // Check if user already reacted with this emoji
      const existingReaction = message.reactions.find(
        reaction => reaction.user.toString() === req.user.id && reaction.emoji === emoji
      );
      
      if (existingReaction) {
        // Remove reaction if it already exists (toggle)
        message.reactions = message.reactions.filter(
          reaction => !(reaction.user.toString() === req.user.id && reaction.emoji === emoji)
        );
      } else {
        // Add reaction
        message.reactions.push({
          emoji,
          user: req.user.id
        });
      }
      
      await message.save();
      
      // Populate message data
      message = await Message.findById(message._id)
        .populate('sender', 'name avatar')
        .populate('readBy', 'name')
        .populate('reactions.user', 'name avatar');
      
      res.status(200).json({
        success: true,
        message
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/messages/{id}:
 *   delete:
 *     summary: Delete a message
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Message ID
 *     responses:
 *       200:
 *         description: Message deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Message not found
 *       500:
 *         description: Server error
 */
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return next(new ErrorResponse(`Message not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is the sender or an admin of the chat
    const chat = await Chat.findById(message.chat);
    if (!chat) {
      return next(new ErrorResponse('Chat not found', 404));
    }
    
    const isAdmin = chat.chatType === 'group' && chat.admins.includes(req.user.id);
    const isSender = message.sender.toString() === req.user.id;
    
    if (!isSender && !isAdmin) {
      return next(new ErrorResponse('Not authorized to delete this message', 401));
    }
    
    // Soft delete the message
    message.isDeleted = true;
    message.content = 'This message has been deleted';
    message.deletedAt = Date.now();
    
    // If there was a file, keep the filename but clear the URL
    if (message.fileUrl) {
      // Don't actually delete the file, just remove the reference
      message.fileUrl = null;
    }
    
    await message.save();
    
    res.status(200).json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/messages/search:
 *   get:
 *     summary: Search messages across all chats
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *         description: Search query
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Number of messages to return
 *     responses:
 *       200:
 *         description: Search results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 count:
 *                   type: integer
 *                 messages:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Message'
 *       400:
 *         description: Search query required
 *       401:
 *         description: Not authorized
 *       500:
 *         description: Server error
 */
router.get('/search/all', protect, async (req, res, next) => {
  try {
    const { query, limit = 20 } = req.query;
    
    if (!query) {
      return next(new ErrorResponse('Search query is required', 400));
    }
    
    // Get all chats the user is part of
    const chats = await Chat.find({ participants: req.user.id }).select('_id');
    const chatIds = chats.map(chat => chat._id);
    
    // Search messages in those chats
    const messages = await Message.find({
      chat: { $in: chatIds },
      isDeleted: false,
      $text: { $search: query }
    })
      .populate('sender', 'name avatar')
      .populate('chat', 'name chatType participants')
      .sort({ score: { $meta: 'textScore' } })
      .limit(parseInt(limit));
    
    res.status(200).json({
      success: true,
      count: messages.length,
      messages
    });
  } catch (error) {
    next(error);
  }
});

export default router;
