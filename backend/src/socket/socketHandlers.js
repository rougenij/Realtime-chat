import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Chat from '../models/Chat.js';
import Message from '../models/Message.js';

// Store online users
const onlineUsers = new Map(); // userId -> socketId
const typingUsers = new Map(); // chatId -> Set of userIds

/**
 * Setup Socket.IO event handlers
 * @param {Object} io - Socket.IO server instance
 */
export const setupSocketHandlers = (io) => {
  // Middleware for authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error: Token not provided'));
      }
      
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Get user from token
      const user = await User.findById(decoded.id);
      
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }
      
      // Attach user to socket
      socket.user = user;
      next();
    } catch (error) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    console.log(`User connected: ${userId}`);
    
    // Add user to online users
    onlineUsers.set(userId, socket.id);
    
    // Update user's online status in database
    User.findByIdAndUpdate(userId, { isOnline: true, lastActive: Date.now() }).catch(err => {
      console.error('Error updating user online status:', err);
    });
    
    // Broadcast to all clients that this user is online
    io.emit('user:status', { userId, status: 'online' });

    // Join user to their chat rooms
    Chat.find({ participants: userId })
      .then(chats => {
        chats.forEach(chat => {
          socket.join(chat._id.toString());
        });
      })
      .catch(err => {
        console.error('Error joining user to chat rooms:', err);
      });

    // Handle new message
    socket.on('message:new', async (data) => {
      try {
        const { chatId, content, contentType = 'text', fileUrl, fileName, fileSize } = data;
        
        // Validate chat exists and user is a participant
        const chat = await Chat.findById(chatId);
        if (!chat) {
          socket.emit('error', { message: 'Chat not found' });
          return;
        }
        
        if (!chat.participants.includes(userId)) {
          socket.emit('error', { message: 'Not authorized to send message to this chat' });
          return;
        }
        
        // Create new message
        const message = await Message.create({
          chat: chatId,
          sender: userId,
          content,
          contentType,
          fileUrl,
          fileName,
          fileSize,
          readBy: [userId] // Mark as read by sender
        });
        
        // Populate sender info
        const populatedMessage = await Message.findById(message._id)
          .populate('sender', 'name avatar')
          .populate('readBy', 'name');
        
        // Update chat with last message
        await Chat.findByIdAndUpdate(chatId, {
          lastMessage: {
            text: content.substring(0, 50),
            sender: userId,
            timestamp: Date.now()
          }
        });
        
        // Send message to all users in the chat
        io.to(chatId).emit('message:received', populatedMessage);
        
        // Send notification to offline users
        chat.participants.forEach(participantId => {
          const participantIdStr = participantId.toString();
          if (participantIdStr !== userId && !onlineUsers.has(participantIdStr)) {
            // Here you would implement push notifications
            console.log(`Should send push notification to user ${participantIdStr}`);
          }
        });
      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicator
    socket.on('typing:start', ({ chatId }) => {
      if (!typingUsers.has(chatId)) {
        typingUsers.set(chatId, new Set());
      }
      
      typingUsers.get(chatId).add(userId);
      
      // Broadcast to chat room that this user is typing
      socket.to(chatId).emit('typing:update', {
        chatId,
        users: Array.from(typingUsers.get(chatId)).map(id => ({ id }))
      });
    });
    
    socket.on('typing:stop', ({ chatId }) => {
      if (typingUsers.has(chatId)) {
        typingUsers.get(chatId).delete(userId);
        
        // Broadcast to chat room that this user stopped typing
        socket.to(chatId).emit('typing:update', {
          chatId,
          users: Array.from(typingUsers.get(chatId)).map(id => ({ id }))
        });
      }
    });

    // Handle read receipts
    socket.on('message:read', async ({ messageId }) => {
      try {
        const message = await Message.findById(messageId);
        
        if (!message) {
          socket.emit('error', { message: 'Message not found' });
          return;
        }
        
        // Mark message as read
        await message.markAsRead(userId);
        
        // Broadcast to chat room that message was read
        io.to(message.chat.toString()).emit('message:read', {
          messageId,
          userId,
          chatId: message.chat
        });
      } catch (error) {
        console.error('Error marking message as read:', error);
        socket.emit('error', { message: 'Failed to mark message as read' });
      }
    });

    // Handle message reactions
    socket.on('message:react', async ({ messageId, emoji, action }) => {
      try {
        const message = await Message.findById(messageId);
        
        if (!message) {
          socket.emit('error', { message: 'Message not found' });
          return;
        }
        
        if (action === 'add') {
          await message.addReaction(emoji, userId);
        } else if (action === 'remove') {
          await message.removeReaction(emoji, userId);
        }
        
        // Broadcast to chat room that reaction was updated
        io.to(message.chat.toString()).emit('message:reaction', {
          messageId,
          userId,
          emoji,
          action
        });
      } catch (error) {
        console.error('Error updating message reaction:', error);
        socket.emit('error', { message: 'Failed to update reaction' });
      }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${userId}`);
      
      // Remove user from online users
      onlineUsers.delete(userId);
      
      // Remove user from typing indicators
      for (const [chatId, users] of typingUsers.entries()) {
        if (users.has(userId)) {
          users.delete(userId);
          
          // Broadcast to chat room that this user stopped typing
          socket.to(chatId).emit('typing:update', {
            chatId,
            users: Array.from(users).map(id => ({ id }))
          });
        }
      }
      
      // Update user's online status in database
      User.findByIdAndUpdate(userId, { 
        isOnline: false, 
        lastActive: Date.now() 
      }).catch(err => {
        console.error('Error updating user offline status:', err);
      });
      
      // Broadcast to all clients that this user is offline
      io.emit('user:status', { userId, status: 'offline' });
    });
  });
};
