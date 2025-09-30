import { useState } from 'react';
import { format } from 'date-fns';
import { 
  MagnifyingGlassIcon, 
  PlusIcon,
  UserGroupIcon,
  UserIcon
} from '@heroicons/react/24/outline';

const ChatSidebar = ({ chats, activeChat, onChatSelect, onCreateChat, currentUserId }) => {
  const [searchTerm, setSearchTerm] = useState('');
  
  // Filter chats based on search term
  const filteredChats = chats.filter(chat => {
    if (!searchTerm) return true;
    
    // For direct chats, search in participant names
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.name.toLowerCase().includes(searchTerm.toLowerCase());
    }
    
    // For group chats, search in chat name
    return chat.name.toLowerCase().includes(searchTerm.toLowerCase());
  });
  
  // Get chat display name
  const getChatName = (chat) => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.name || 'Unknown User';
    }
    return chat.name;
  };
  
  // Get chat avatar
  const getChatAvatar = (chat) => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.avatar || '/default-avatar.png';
    }
    return chat.avatar || '/default-group-avatar.png';
  };
  
  // Get last message preview
  const getLastMessagePreview = (chat) => {
    if (!chat.lastMessage) return 'No messages yet';
    return chat.lastMessage.text;
  };
  
  // Get last message time
  const getLastMessageTime = (chat) => {
    if (!chat.lastMessage?.timestamp) return '';
    const date = new Date(chat.lastMessage.timestamp);
    const now = new Date();
    
    // If today, show time only
    if (date.toDateString() === now.toDateString()) {
      return format(date, 'h:mm a');
    }
    
    // If this year, show month and day
    if (date.getFullYear() === now.getFullYear()) {
      return format(date, 'MMM d');
    }
    
    // Otherwise show date with year
    return format(date, 'MM/dd/yy');
  };
  
  // Check if user is online
  const isUserOnline = (chat) => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.isOnline || false;
    }
    return false;
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Chats</h2>
          <button
            onClick={onCreateChat}
            className="p-2 rounded-full bg-primary-100 text-primary-600 hover:bg-primary-200 dark:bg-primary-900 dark:text-primary-400 dark:hover:bg-primary-800"
            aria-label="Create new chat"
          >
            <PlusIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            className="input pl-10"
            placeholder="Search chats..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {filteredChats.length > 0 ? (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {filteredChats.map(chat => (
              <li 
                key={chat._id}
                className={`
                  cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-750
                  ${activeChat?._id === chat._id ? 'bg-gray-100 dark:bg-gray-700' : ''}
                `}
                onClick={() => onChatSelect(chat._id)}
              >
                <div className="px-4 py-3 flex items-center">
                  <div className="relative flex-shrink-0">
                    <img
                      src={getChatAvatar(chat)}
                      alt={getChatName(chat)}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    {chat.chatType === 'direct' && (
                      <span className={`absolute bottom-0 right-0 block h-3 w-3 rounded-full ring-2 ring-white ${
                        isUserOnline(chat)
                          ? 'bg-green-400'
                          : 'bg-gray-300'
                      }`}></span>
                    )}
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <div className="flex justify-between items-baseline">
                      <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {getChatName(chat)}
                      </h3>
                      <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap ml-1">
                        {getLastMessageTime(chat)}
                      </span>
                    </div>
                    <div className="flex items-center mt-1">
                      {chat.chatType === 'group' ? (
                        <UserGroupIcon className="h-3 w-3 text-gray-400 mr-1" />
                      ) : (
                        <UserIcon className="h-3 w-3 text-gray-400 mr-1" />
                      )}
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {getLastMessagePreview(chat)}
                      </p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4 text-center">
            <p className="text-gray-500 dark:text-gray-400">
              {searchTerm ? 'No chats found' : 'No chats yet'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatSidebar;
