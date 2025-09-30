import express from 'express';
import { body, validationResult } from 'express-validator';
import mongoose from 'mongoose';
import Chat from '../models/Chat.js';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { protect } from '../middleware/auth.js';
import { ErrorResponse } from '../middleware/errorHandler.js';

const router = express.Router();

/**
 * @swagger
 * /api/chats:
 *   get:
 *     summary: Get all chats for current user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of chats
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 count:
 *                   type: integer
 *                 chats:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Chat'
 *       401:
 *         description: Not authorized
 *       500:
 *         description: Server error
 */
router.get('/', protect, async (req, res, next) => {
  try {
    // Find all chats where current user is a participant
    const chats = await Chat.find({ 
      participants: req.user.id,
      isActive: true
    })
      .populate('participants', 'name avatar isOnline lastActive')
      .populate('lastMessage.sender', 'name')
      .sort({ 'lastMessage.timestamp': -1 });
    
    res.status(200).json({
      success: true,
      count: chats.length,
      chats
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/{id}:
 *   get:
 *     summary: Get a single chat by ID
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *     responses:
 *       200:
 *         description: Chat details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       404:
 *         description: Chat not found
 *       401:
 *         description: Not authorized
 *       500:
 *         description: Server error
 */
router.get('/:id', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findById(req.params.id)
      .populate('participants', 'name avatar isOnline lastActive')
      .populate('admins', 'name avatar')
      .populate('creator', 'name avatar');
    
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.some(p => p._id.toString() === req.user.id)) {
      return next(new ErrorResponse('Not authorized to access this chat', 401));
    }
    
    res.status(200).json({
      success: true,
      chat
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/direct/{userId}:
 *   get:
 *     summary: Get or create a direct chat with another user
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to chat with
 *     responses:
 *       200:
 *         description: Chat details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *                 created:
 *                   type: boolean
 *       404:
 *         description: User not found
 *       401:
 *         description: Not authorized
 *       500:
 *         description: Server error
 */
router.get('/direct/:userId', protect, async (req, res, next) => {
  try {
    const otherUserId = req.params.userId;
    
    // Check if other user exists
    const otherUser = await User.findById(otherUserId);
    if (!otherUser) {
      return next(new ErrorResponse(`User not found with id of ${otherUserId}`, 404));
    }
    
    // Check if direct chat already exists
    let chat = await Chat.findOne({
      chatType: 'direct',
      participants: { 
        $all: [
          req.user.id, 
          otherUserId
        ],
        $size: 2
      }
    }).populate('participants', 'name avatar isOnline lastActive');
    
    let created = false;
    
    // If chat doesn't exist, create it
    if (!chat) {
      chat = await Chat.create({
        chatType: 'direct',
        participants: [req.user.id, otherUserId]
      });
      
      // Populate participants
      chat = await Chat.findById(chat._id)
        .populate('participants', 'name avatar isOnline lastActive');
      
      created = true;
    }
    
    res.status(200).json({
      success: true,
      chat,
      created
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/group:
 *   post:
 *     summary: Create a new group chat
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - participants
 *             properties:
 *               name:
 *                 type: string
 *               participants:
 *                 type: array
 *                 items:
 *                   type: string
 *               description:
 *                 type: string
 *               avatar:
 *                 type: string
 *     responses:
 *       201:
 *         description: Group chat created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authorized
 *       500:
 *         description: Server error
 */
router.post(
  '/group',
  [
    protect,
    body('name').notEmpty().withMessage('Group name is required'),
    body('participants')
      .isArray({ min: 1 })
      .withMessage('At least one participant is required')
  ],
  async (req, res, next) => {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      
      const { name, participants, description, avatar } = req.body;
      
      // Ensure all participants exist
      const uniqueParticipants = [...new Set([...participants, req.user.id])];
      
      // Validate all participant IDs are valid MongoDB ObjectIds
      const validParticipants = uniqueParticipants.filter(id => 
        mongoose.Types.ObjectId.isValid(id)
      );
      
      // Check if all participants exist
      const existingUsers = await User.find({
        _id: { $in: validParticipants }
      }).select('_id');
      
      if (existingUsers.length !== validParticipants.length) {
        return next(new ErrorResponse('One or more participants do not exist', 400));
      }
      
      // Create group chat
      const chat = await Chat.create({
        name,
        chatType: 'group',
        participants: validParticipants,
        admins: [req.user.id],
        creator: req.user.id,
        description,
        avatar: avatar || 'default-group-avatar.png'
      });
      
      // Populate chat data
      const populatedChat = await Chat.findById(chat._id)
        .populate('participants', 'name avatar isOnline lastActive')
        .populate('admins', 'name avatar')
        .populate('creator', 'name avatar');
      
      res.status(201).json({
        success: true,
        chat: populatedChat
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/chats/{id}:
 *   put:
 *     summary: Update a group chat
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               avatar:
 *                 type: string
 *     responses:
 *       200:
 *         description: Chat updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       400:
 *         description: Cannot update direct chat
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.put('/:id', protect, async (req, res, next) => {
  try {
    let chat = await Chat.findById(req.params.id);
    
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to update this chat', 401));
    }
    
    // Check if direct chat
    if (chat.chatType === 'direct') {
      return next(new ErrorResponse('Cannot update direct chat', 400));
    }
    
    // Check if user is an admin
    if (!chat.admins.includes(req.user.id)) {
      return next(new ErrorResponse('Only admins can update group chat', 403));
    }
    
    const { name, description, avatar } = req.body;
    
    // Update fields
    if (name) chat.name = name;
    if (description !== undefined) chat.description = description;
    if (avatar) chat.avatar = avatar;
    
    await chat.save();
    
    // Populate chat data
    chat = await Chat.findById(chat._id)
      .populate('participants', 'name avatar isOnline lastActive')
      .populate('admins', 'name avatar')
      .populate('creator', 'name avatar');
    
    res.status(200).json({
      success: true,
      chat
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/{id}/participants:
 *   post:
 *     summary: Add participants to a group chat
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 *               - participants
 *             properties:
 *               participants:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Participants added
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       400:
 *         description: Cannot add participants to direct chat
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.post(
  '/:id/participants',
  [
    protect,
    body('participants')
      .isArray({ min: 1 })
      .withMessage('At least one participant is required')
  ],
  async (req, res, next) => {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      
      let chat = await Chat.findById(req.params.id);
      
      if (!chat) {
        return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
      }
      
      // Check if user is a participant
      if (!chat.participants.includes(req.user.id)) {
        return next(new ErrorResponse('Not authorized to update this chat', 401));
      }
      
      // Check if direct chat
      if (chat.chatType === 'direct') {
        return next(new ErrorResponse('Cannot add participants to direct chat', 400));
      }
      
      // Check if user is an admin
      if (!chat.admins.includes(req.user.id)) {
        return next(new ErrorResponse('Only admins can add participants', 403));
      }
      
      const { participants } = req.body;
      
      // Validate all participant IDs are valid MongoDB ObjectIds
      const validParticipants = participants.filter(id => 
        mongoose.Types.ObjectId.isValid(id)
      );
      
      // Check if all participants exist
      const existingUsers = await User.find({
        _id: { $in: validParticipants }
      }).select('_id');
      
      if (existingUsers.length !== validParticipants.length) {
        return next(new ErrorResponse('One or more participants do not exist', 400));
      }
      
      // Add new participants (avoiding duplicates)
      const currentParticipantIds = chat.participants.map(p => p.toString());
      const newParticipants = validParticipants.filter(
        id => !currentParticipantIds.includes(id)
      );
      
      if (newParticipants.length === 0) {
        return res.status(200).json({
          success: true,
          message: 'All participants are already in the chat',
          chat
        });
      }
      
      chat.participants = [...chat.participants, ...newParticipants];
      await chat.save();
      
      // Populate chat data
      chat = await Chat.findById(chat._id)
        .populate('participants', 'name avatar isOnline lastActive')
        .populate('admins', 'name avatar')
        .populate('creator', 'name avatar');
      
      res.status(200).json({
        success: true,
        chat
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/chats/{id}/participants/{userId}:
 *   delete:
 *     summary: Remove a participant from a group chat
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to remove
 *     responses:
 *       200:
 *         description: Participant removed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       400:
 *         description: Cannot remove participant from direct chat
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.delete('/:id/participants/:userId', protect, async (req, res, next) => {
  try {
    let chat = await Chat.findById(req.params.id);
    
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to update this chat', 401));
    }
    
    // Check if direct chat
    if (chat.chatType === 'direct') {
      return next(new ErrorResponse('Cannot remove participant from direct chat', 400));
    }
    
    const userToRemove = req.params.userId;
    
    // Users can remove themselves, otherwise only admins can remove others
    if (userToRemove !== req.user.id && !chat.admins.includes(req.user.id)) {
      return next(new ErrorResponse('Only admins can remove other participants', 403));
    }
    
    // Cannot remove the creator unless it's self-removal
    if (userToRemove === chat.creator.toString() && userToRemove !== req.user.id) {
      return next(new ErrorResponse('Cannot remove the creator of the group', 403));
    }
    
    // Remove participant
    chat.participants = chat.participants.filter(
      p => p.toString() !== userToRemove
    );
    
    // If removing an admin, also remove from admins array
    if (chat.admins.includes(userToRemove)) {
      chat.admins = chat.admins.filter(
        a => a.toString() !== userToRemove
      );
    }
    
    // If removing the creator, assign a new creator if admins exist
    if (userToRemove === chat.creator.toString()) {
      if (chat.admins.length > 0) {
        chat.creator = chat.admins[0];
      } else if (chat.participants.length > 0) {
        chat.creator = chat.participants[0];
        chat.admins = [chat.participants[0]];
      }
    }
    
    // If no participants left, mark chat as inactive
    if (chat.participants.length < 2) {
      chat.isActive = false;
    }
    
    await chat.save();
    
    // Populate chat data
    chat = await Chat.findById(chat._id)
      .populate('participants', 'name avatar isOnline lastActive')
      .populate('admins', 'name avatar')
      .populate('creator', 'name avatar');
    
    res.status(200).json({
      success: true,
      chat
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/{id}/admins/{userId}:
 *   post:
 *     summary: Make a participant an admin
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to make admin
 *     responses:
 *       200:
 *         description: User made admin
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       400:
 *         description: Cannot make admin in direct chat
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.post('/:id/admins/:userId', protect, async (req, res, next) => {
  try {
    let chat = await Chat.findById(req.params.id);
    
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to update this chat', 401));
    }
    
    // Check if direct chat
    if (chat.chatType === 'direct') {
      return next(new ErrorResponse('Cannot make admin in direct chat', 400));
    }
    
    // Check if user is an admin
    if (!chat.admins.includes(req.user.id)) {
      return next(new ErrorResponse('Only admins can make other users admin', 403));
    }
    
    const userToPromote = req.params.userId;
    
    // Check if user to promote is a participant
    if (!chat.participants.includes(userToPromote)) {
      return next(new ErrorResponse('User is not a participant in this chat', 400));
    }
    
    // Check if user is already an admin
    if (chat.admins.includes(userToPromote)) {
      return res.status(200).json({
        success: true,
        message: 'User is already an admin',
        chat
      });
    }
    
    // Add user to admins
    chat.admins.push(userToPromote);
    await chat.save();
    
    // Populate chat data
    chat = await Chat.findById(chat._id)
      .populate('participants', 'name avatar isOnline lastActive')
      .populate('admins', 'name avatar')
      .populate('creator', 'name avatar');
    
    res.status(200).json({
      success: true,
      chat
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/{id}/admins/{userId}:
 *   delete:
 *     summary: Remove admin status from a participant
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to remove admin status
 *     responses:
 *       200:
 *         description: Admin status removed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 chat:
 *                   $ref: '#/components/schemas/Chat'
 *       400:
 *         description: Cannot remove admin in direct chat
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.delete('/:id/admins/:userId', protect, async (req, res, next) => {
  try {
    let chat = await Chat.findById(req.params.id);
    
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
    }
    
    // Check if user is a participant
    if (!chat.participants.includes(req.user.id)) {
      return next(new ErrorResponse('Not authorized to update this chat', 401));
    }
    
    // Check if direct chat
    if (chat.chatType === 'direct') {
      return next(new ErrorResponse('Cannot remove admin in direct chat', 400));
    }
    
    // Check if user is an admin
    if (!chat.admins.includes(req.user.id)) {
      return next(new ErrorResponse('Only admins can remove admin status', 403));
    }
    
    const userToDemote = req.params.userId;
    
    // Cannot demote the creator
    if (userToDemote === chat.creator.toString()) {
      return next(new ErrorResponse('Cannot remove admin status from the creator', 403));
    }
    
    // Check if user is an admin
    if (!chat.admins.includes(userToDemote)) {
      return res.status(200).json({
        success: true,
        message: 'User is not an admin',
        chat
      });
    }
    
    // Remove user from admins
    chat.admins = chat.admins.filter(a => a.toString() !== userToDemote);
    await chat.save();
    
    // Populate chat data
    chat = await Chat.findById(chat._id)
      .populate('participants', 'name avatar isOnline lastActive')
      .populate('admins', 'name avatar')
      .populate('creator', 'name avatar');
    
    res.status(200).json({
      success: true,
      chat
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/chats/{id}:
 *   delete:
 *     summary: Delete a chat
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Chat ID
 *     responses:
 *       200:
 *         description: Chat deleted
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
 *         description: Chat not found
 *       500:
 *         description: Server error
 */
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const chat = await Chat.findById(req.params.id);
    
    if (!chat) {
      return next(new ErrorResponse(`Chat not found with id of ${req.params.id}`, 404));
    }
    
    // For direct chats, either participant can delete
    if (chat.chatType === 'direct') {
      if (!chat.participants.includes(req.user.id)) {
        return next(new ErrorResponse('Not authorized to delete this chat', 401));
      }
    } else {
      // For group chats, only creator or admin can delete
      if (chat.creator.toString() !== req.user.id && !chat.admins.includes(req.user.id)) {
        return next(new ErrorResponse('Only creator or admins can delete this chat', 401));
      }
    }
    
    // Mark chat as inactive instead of deleting
    chat.isActive = false;
    await chat.save();
    
    res.status(200).json({
      success: true,
      message: 'Chat deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
