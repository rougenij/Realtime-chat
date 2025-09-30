import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { 
  ChatBubbleLeftRightIcon, 
  UserGroupIcon, 
  UserIcon,
  PlusIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';

const Dashboard = () => {
  const { user } = useAuthStore();
  const { chats, fetchChats, isLoading, error } = useChatStore();
  const [searchTerm, setSearchTerm] = useState('');
  
  useEffect(() => {
    fetchChats();
  }, [fetchChats]);
  
  // Filter chats based on search term
  const filteredChats = chats.filter(chat => {
    if (!searchTerm) return true;
    
    // For direct chats, search in participant names
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== user?._id);
      return otherParticipant?.name.toLowerCase().includes(searchTerm.toLowerCase());
    }
    
    // For group chats, search in chat name
    return chat.name.toLowerCase().includes(searchTerm.toLowerCase());
  });
  
  // Get chat display name
  const getChatName = (chat) => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== user?._id);
      return otherParticipant?.name || 'Unknown User';
    }
    return chat.name;
  };
  
  // Get chat avatar
  const getChatAvatar = (chat) => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== user?._id);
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
    return format(new Date(chat.lastMessage.timestamp), 'MMM d, h:mm a');
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <Link 
          to="/chat" 
          className="btn btn-primary flex items-center"
        >
          <PlusIcon className="h-5 w-5 mr-1" />
          New Chat
        </Link>
      </div>
      
      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400 rounded-md">
          {error}
        </div>
      )}
      
      <div className="mb-6">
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
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 dark:border-primary-400"></div>
          </div>
        ) : filteredChats.length > 0 ? (
          filteredChats.map(chat => (
            <Link
              key={chat._id}
              to={`/chat/${chat._id}`}
              className="card hover:shadow-lg transition-shadow duration-200"
            >
              <div className="p-4 flex items-start">
                <div className="relative flex-shrink-0">
                  <img
                    src={getChatAvatar(chat)}
                    alt={getChatName(chat)}
                    className="h-12 w-12 rounded-full object-cover"
                  />
                  {chat.chatType === 'direct' && (
                    <span className={`absolute bottom-0 right-0 block h-3 w-3 rounded-full ring-2 ring-white ${
                      chat.participants.find(p => p._id !== user?._id)?.isOnline
                        ? 'bg-green-400'
                        : 'bg-gray-300'
                    }`}></span>
                  )}
                </div>
                <div className="ml-4 flex-1">
                  <div className="flex justify-between">
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white truncate">
                      {getChatName(chat)}
                    </h3>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {getLastMessageTime(chat)}
                    </span>
                  </div>
                  <div className="flex items-center mt-1">
                    {chat.chatType === 'group' ? (
                      <UserGroupIcon className="h-4 w-4 text-gray-400 mr-1" />
                    ) : (
                      <UserIcon className="h-4 w-4 text-gray-400 mr-1" />
                    )}
                    <span className="text-sm text-gray-500 dark:text-gray-400 truncate">
                      {chat.chatType === 'group' 
                        ? `${chat.participants.length} members` 
                        : 'Direct message'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 truncate">
                    {getLastMessagePreview(chat)}
                  </p>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <div className="col-span-full text-center py-8">
            <ChatBubbleLeftRightIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-white">No chats found</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {searchTerm 
                ? 'No chats match your search criteria' 
                : 'Start a new conversation to begin chatting'}
            </p>
            <div className="mt-6">
              <Link to="/chat" className="btn btn-primary">
                Start a new chat
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
