import { create } from 'zustand';
import axios from 'axios';
import { io } from 'socket.io-client';

export const useChatStore = create((set, get) => {
  // Initialize socket as null
  let socket = null;

  return {
    // State
    chats: [],
    activeChat: null,
    messages: [],
    onlineUsers: [],
    typingUsers: {},
    isLoading: false,
    error: null,
    hasMoreMessages: true,
    oldestMessageId: null,
    socket: null,
    
    // Connect to socket
    connectSocket: (token) => {
      if (socket) return;

      // Create socket connection
      socket = io('/', {
        auth: { token },
      });

      // Set up event listeners
      socket.on('connect', () => {
        console.log('Socket connected');
        set({ socket });
      });

      socket.on('disconnect', () => {
        console.log('Socket disconnected');
      });

      socket.on('error', (error) => {
        console.error('Socket error:', error);
        set({ error: error.message });
      });

      // Handle user status updates
      socket.on('user:status', ({ userId, status }) => {
        set((state) => {
          // Update chats with user status
          const updatedChats = state.chats.map(chat => {
            const updatedParticipants = chat.participants.map(participant => {
              if (participant._id === userId) {
                return { ...participant, isOnline: status === 'online' };
              }
              return participant;
            });
            return { ...chat, participants: updatedParticipants };
          });

          // Update online users list
          let updatedOnlineUsers = [...state.onlineUsers];
          if (status === 'online' && !updatedOnlineUsers.includes(userId)) {
            updatedOnlineUsers.push(userId);
          } else if (status === 'offline') {
            updatedOnlineUsers = updatedOnlineUsers.filter(id => id !== userId);
          }

          return { chats: updatedChats, onlineUsers: updatedOnlineUsers };
        });
      });

      // Handle new messages
      socket.on('message:received', (message) => {
        set((state) => {
          // Only add message if it's for the active chat
          if (state.activeChat && message.chat === state.activeChat._id) {
            return { 
              messages: [...state.messages, message],
            };
          }
          return state;
        });

        // Update chat list with new message
        get().fetchChats();
      });

      // Handle typing indicators
      socket.on('typing:update', ({ chatId, users }) => {
        set((state) => ({
          typingUsers: {
            ...state.typingUsers,
            [chatId]: users
          }
        }));
      });

      // Handle read receipts
      socket.on('message:read', ({ messageId, userId }) => {
        set((state) => {
          const updatedMessages = state.messages.map(message => {
            if (message._id === messageId && !message.readBy.some(user => user._id === userId)) {
              return {
                ...message,
                readBy: [...message.readBy, { _id: userId }]
              };
            }
            return message;
          });
          return { messages: updatedMessages };
        });
      });

      // Handle reactions
      socket.on('message:reaction', ({ messageId, userId, emoji, action }) => {
        set((state) => {
          const updatedMessages = state.messages.map(message => {
            if (message._id === messageId) {
              let updatedReactions = [...message.reactions];
              
              if (action === 'add') {
                // Add reaction if it doesn't exist
                if (!updatedReactions.some(r => r.user._id === userId && r.emoji === emoji)) {
                  updatedReactions.push({ emoji, user: { _id: userId } });
                }
              } else if (action === 'remove') {
                // Remove reaction
                updatedReactions = updatedReactions.filter(
                  r => !(r.user._id === userId && r.emoji === emoji)
                );
              }
              
              return { ...message, reactions: updatedReactions };
            }
            return message;
          });
          
          return { messages: updatedMessages };
        });
      });
    },

    // Disconnect socket
    disconnectSocket: () => {
      if (socket) {
        socket.disconnect();
        socket = null;
        set({ socket: null });
      }
    },

    // Fetch all chats
    fetchChats: async () => {
      try {
        set({ isLoading: true, error: null });
        const response = await axios.get('/api/chats', {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });
        set({ chats: response.data.chats, isLoading: false });
      } catch (error) {
        console.error('Error fetching chats:', error);
        set({ 
          isLoading: false, 
          error: error.response?.data?.error || 'Failed to fetch chats' 
        });
      }
    },

    // Fetch or create direct chat
    fetchOrCreateDirectChat: async (userId) => {
      try {
        set({ isLoading: true, error: null });
        const response = await axios.get(`/api/chats/direct/${userId}`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });
        
        // If chat is new, add it to chats list
        if (response.data.created) {
          set((state) => ({
            chats: [response.data.chat, ...state.chats],
          }));
        }
        
        set({ 
          activeChat: response.data.chat, 
          isLoading: false,
          messages: [],
          hasMoreMessages: true,
          oldestMessageId: null
        });
        
        // Fetch messages for this chat
        get().fetchMessages(response.data.chat._id);
        
        return response.data.chat;
      } catch (error) {
        console.error('Error fetching direct chat:', error);
        set({ 
          isLoading: false, 
          error: error.response?.data?.error || 'Failed to fetch direct chat' 
        });
        return null;
      }
    },

    // Create group chat
    createGroupChat: async (chatData) => {
      try {
        set({ isLoading: true, error: null });
        const response = await axios.post('/api/chats/group', chatData, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });
        
        set((state) => ({
          chats: [response.data.chat, ...state.chats],
          activeChat: response.data.chat,
          isLoading: false,
          messages: [],
          hasMoreMessages: true,
          oldestMessageId: null
        }));
        
        return response.data.chat;
      } catch (error) {
        console.error('Error creating group chat:', error);
        set({ 
          isLoading: false, 
          error: error.response?.data?.error || 'Failed to create group chat' 
        });
        return null;
      }
    },

    // Set active chat
    setActiveChat: async (chatId) => {
      // Find chat in existing chats
      const chat = get().chats.find(c => c._id === chatId);
      if (!chat) return;
      
      set({ 
        activeChat: chat,
        messages: [],
        hasMoreMessages: true,
        oldestMessageId: null
      });
      
      // Fetch messages for this chat
      await get().fetchMessages(chatId);
    },

    // Fetch messages for a chat
    fetchMessages: async (chatId, before = null) => {
      try {
        set({ isLoading: true, error: null });
        
        let url = `/api/messages/${chatId}`;
        const params = { limit: 50 };
        
        if (before) {
          params.before = before;
        }
        
        const response = await axios.get(url, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
          params
        });
        
        set((state) => {
          // If loading older messages, append to the beginning
          const updatedMessages = before
            ? [...response.data.messages, ...state.messages]
            : response.data.messages;
            
          // Set oldest message ID for pagination
          const oldestMessageId = updatedMessages.length > 0 
            ? updatedMessages[0]._id 
            : null;
            
          return {
            messages: updatedMessages,
            hasMoreMessages: response.data.hasMore,
            oldestMessageId,
            isLoading: false
          };
        });
        
        // Mark messages as read
        if (response.data.messages.length > 0) {
          await axios.put(`/api/messages/${chatId}/read-all`, {}, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          });
        }
      } catch (error) {
        console.error('Error fetching messages:', error);
        set({ 
          isLoading: false, 
          error: error.response?.data?.error || 'Failed to fetch messages' 
        });
      }
    },

    // Load more messages (pagination)
    loadMoreMessages: async () => {
      const { activeChat, oldestMessageId, hasMoreMessages } = get();
      
      if (!activeChat || !hasMoreMessages || !oldestMessageId) return;
      
      await get().fetchMessages(activeChat._id, oldestMessageId);
    },

    // Send a message
    sendMessage: async (content, contentType = 'text') => {
      const { activeChat, socket } = get();
      if (!activeChat || !socket) return;
      
      // Emit message via socket
      socket.emit('message:new', {
        chatId: activeChat._id,
        content,
        contentType
      });
    },

    // Upload file and send as message
    uploadFile: async (file, content = '') => {
      try {
        const { activeChat } = get();
        if (!activeChat) return;
        
        const formData = new FormData();
        formData.append('file', file);
        if (content) formData.append('content', content);
        
        const response = await axios.post(`/api/messages/${activeChat._id}/upload`, formData, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'multipart/form-data'
          }
        });
        
        // Add message to state
        set((state) => ({
          messages: [...state.messages, response.data.message]
        }));
        
        return response.data.message;
      } catch (error) {
        console.error('Error uploading file:', error);
        set({ 
          error: error.response?.data?.error || 'Failed to upload file' 
        });
        return null;
      }
    },

    // Send typing indicator
    sendTypingStatus: (isTyping) => {
      const { activeChat, socket } = get();
      if (!activeChat || !socket) return;
      
      if (isTyping) {
        socket.emit('typing:start', { chatId: activeChat._id });
      } else {
        socket.emit('typing:stop', { chatId: activeChat._id });
      }
    },

    // Mark message as read
    markMessageAsRead: (messageId) => {
      const { socket } = get();
      if (!socket) return;
      
      socket.emit('message:read', { messageId });
    },

    // Add or remove reaction to message
    toggleReaction: (messageId, emoji) => {
      const { socket, messages } = get();
      if (!socket) return;
      
      // Find message and check if user already reacted with this emoji
      const message = messages.find(m => m._id === messageId);
      if (!message) return;
      
      const userId = get().userId;
      const hasReacted = message.reactions.some(
        r => r.user._id === userId && r.emoji === emoji
      );
      
      // Toggle reaction
      socket.emit('message:react', { 
        messageId, 
        emoji, 
        action: hasReacted ? 'remove' : 'add' 
      });
    },

    // Search messages
    searchMessages: async (query) => {
      try {
        set({ isLoading: true, error: null });
        
        const response = await axios.get('/api/messages/search', {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
          params: { query }
        });
        
        set({ isLoading: false });
        return response.data.messages;
      } catch (error) {
        console.error('Error searching messages:', error);
        set({ 
          isLoading: false, 
          error: error.response?.data?.error || 'Failed to search messages' 
        });
        return [];
      }
    },

    // Clear errors
    clearError: () => set({ error: null }),
  };
});
