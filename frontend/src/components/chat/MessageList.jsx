import { useEffect, useRef, useState } from 'react';
import { useChatStore } from '../../store/chatStore';
import { format } from 'date-fns';
import { ArrowDownCircleIcon } from '@heroicons/react/24/outline';
import MessageItem from './MessageItem.jsx';

const MessageList = ({ chatId, currentUserId }) => {
  const { 
    messages, 
    fetchMessages, 
    loadMoreMessages, 
    hasMoreMessages, 
    isLoading, 
    typingUsers 
  } = useChatStore();
  
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  
  // Fetch messages when chatId changes
  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId);
      setInitialLoad(true);
    }
  }, [chatId, fetchMessages]);
  
  // Scroll to bottom on initial load or new message
  useEffect(() => {
    if (messages.length > 0 && initialLoad) {
      scrollToBottom();
      setInitialLoad(false);
    }
  }, [messages, initialLoad]);
  
  // Handle scroll to load more messages
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    
    const handleScroll = () => {
      // Show scroll button when not at bottom
      const isAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      setShowScrollButton(!isAtBottom);
      
      // Load more messages when scrolled to top
      if (container.scrollTop < 50 && hasMoreMessages && !isLoading) {
        // Save current scroll position
        const scrollHeight = container.scrollHeight;
        
        // Load more messages
        loadMoreMessages().then(() => {
          // Restore scroll position
          if (container) {
            const newScrollHeight = container.scrollHeight;
            container.scrollTop = newScrollHeight - scrollHeight;
          }
        });
      }
    };
    
    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasMoreMessages, isLoading, loadMoreMessages]);
  
  // Scroll to bottom function
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  
  // Group messages by date
  const groupedMessages = messages.reduce((groups, message) => {
    const date = new Date(message.createdAt);
    const dateStr = format(date, 'yyyy-MM-dd');
    
    if (!groups[dateStr]) {
      groups[dateStr] = [];
    }
    
    groups[dateStr].push(message);
    return groups;
  }, {});
  
  // Format date for display
  const formatDateHeader = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (dateStr === format(today, 'yyyy-MM-dd')) {
      return 'Today';
    } else if (dateStr === format(yesterday, 'yyyy-MM-dd')) {
      return 'Yesterday';
    } else {
      return format(date, 'MMMM d, yyyy');
    }
  };
  
  // Get typing users for this chat
  const chatTypingUsers = typingUsers[chatId] || [];
  
  // Filter out current user from typing users
  const otherTypingUsers = chatTypingUsers.filter(user => user.id !== currentUserId);

  return (
    <div 
      ref={messagesContainerRef}
      className="flex-1 overflow-y-auto p-4 bg-gray-50 dark:bg-gray-900"
    >
      {/* Loading indicator */}
      {isLoading && messages.length === 0 && (
        <div className="flex justify-center py-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-600 dark:border-primary-400"></div>
        </div>
      )}
      
      {/* Messages */}
      {Object.keys(groupedMessages).map(dateStr => (
        <div key={dateStr}>
          {/* Date header */}
          <div className="flex justify-center my-4">
            <div className="bg-gray-200 dark:bg-gray-700 px-3 py-1 rounded-full text-xs text-gray-600 dark:text-gray-300">
              {formatDateHeader(dateStr)}
            </div>
          </div>
          
          {/* Messages for this date */}
          {groupedMessages[dateStr].map((message, index) => (
            <MessageItem
              key={message._id}
              message={message}
              isOwnMessage={message.sender._id === currentUserId}
              showAvatar={
                index === 0 || 
                groupedMessages[dateStr][index - 1].sender._id !== message.sender._id
              }
              currentUserId={currentUserId}
            />
          ))}
        </div>
      ))}
      
      {/* Typing indicator */}
      {otherTypingUsers.length > 0 && (
        <div className="flex items-center mt-2 ml-12">
          <div className="flex space-x-1">
            <div className="h-2 w-2 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce"></div>
            <div className="h-2 w-2 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            <div className="h-2 w-2 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
          </div>
          <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
            {otherTypingUsers.length === 1 
              ? 'Someone is typing...' 
              : `${otherTypingUsers.length} people are typing...`}
          </span>
        </div>
      )}
      
      {/* Invisible element to scroll to */}
      <div ref={messagesEndRef} />
      
      {/* Scroll to bottom button */}
      {showScrollButton && (
        <button
          onClick={scrollToBottom}
          className="fixed bottom-24 right-8 bg-primary-600 text-white p-2 rounded-full shadow-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:bg-primary-700 dark:hover:bg-primary-600"
          aria-label="Scroll to bottom"
        >
          <ArrowDownCircleIcon className="h-6 w-6" />
        </button>
      )}
    </div>
  );
};

export default MessageList;
