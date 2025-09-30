import { useState } from 'react';
import { format } from 'date-fns';
import { 
  CheckIcon, 
  CheckCircleIcon,
  EllipsisHorizontalIcon,
  FaceSmileIcon,
  DocumentIcon,
  PhotoIcon,
  VideoCameraIcon,
  MusicalNoteIcon,
  TrashIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';
import { Menu, Transition } from '@headlessui/react';
import { useChatStore } from '../../store/chatStore';
import EmojiPicker from 'emoji-picker-react';

const MessageItem = ({ message, isOwnMessage, showAvatar, currentUserId }) => {
  const { toggleReaction } = useChatStore();
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  
  // Format time
  const formatTime = (dateString) => {
    return format(new Date(dateString), 'h:mm a');
  };
  
  // Handle emoji selection
  const handleEmojiSelect = (emojiData) => {
    toggleReaction(message._id, emojiData.emoji);
    setShowEmojiPicker(false);
  };
  
  // Get file icon based on content type
  const getFileIcon = () => {
    switch (message.contentType) {
      case 'image':
        return <PhotoIcon className="h-5 w-5" />;
      case 'video':
        return <VideoCameraIcon className="h-5 w-5" />;
      case 'audio':
        return <MusicalNoteIcon className="h-5 w-5" />;
      default:
        return <DocumentIcon className="h-5 w-5" />;
    }
  };
  
  // Check if message is read by all participants
  const isReadByAll = () => {
    // If it's the user's own message, check if it's read by others
    if (isOwnMessage) {
      // This is simplified - in a real app, you'd check against all chat participants
      return message.readBy && message.readBy.length > 1;
    }
    return false;
  };
  
  // Check if current user has reacted with this emoji
  const hasUserReacted = (emoji) => {
    return message.reactions?.some(
      reaction => reaction.user._id === currentUserId && reaction.emoji === emoji
    );
  };
  
  // Count reactions by emoji
  const getReactionCount = (emoji) => {
    return message.reactions?.filter(reaction => reaction.emoji === emoji).length || 0;
  };
  
  // Get unique emojis used in reactions
  const getUniqueEmojis = () => {
    if (!message.reactions || message.reactions.length === 0) return [];
    
    const emojis = {};
    message.reactions.forEach(reaction => {
      emojis[reaction.emoji] = true;
    });
    
    return Object.keys(emojis);
  };
  
  // Render message content based on type
  const renderMessageContent = () => {
    if (message.isDeleted) {
      return (
        <div className="italic text-gray-500 dark:text-gray-400">
          This message has been deleted
        </div>
      );
    }
    
    switch (message.contentType) {
      case 'image':
        return (
          <div className="mt-1 max-w-sm">
            <img 
              src={message.fileUrl} 
              alt={message.content}
              className="rounded-lg max-h-60 object-contain"
            />
            {message.content && (
              <p className="mt-1 text-sm">{message.content}</p>
            )}
          </div>
        );
        
      case 'file':
      case 'audio':
      case 'video':
        return (
          <div className="mt-1">
            <a 
              href={message.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-full">
                {getFileIcon()}
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                  {message.fileName || 'File'}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {message.fileSize ? `${Math.round(message.fileSize / 1024)} KB` : ''}
                </p>
              </div>
            </a>
            {message.content && message.content !== message.fileName && (
              <p className="mt-1 text-sm">{message.content}</p>
            )}
          </div>
        );
        
      default:
        return <p>{message.content}</p>;
    }
  };

  return (
    <div className={`flex mb-4 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
      {/* Avatar for other users' messages */}
      {!isOwnMessage && (
        <div className="flex-shrink-0 mr-3">
          {showAvatar ? (
            <img
              src={message.sender.avatar || '/default-avatar.png'}
              alt={message.sender.name}
              className="h-10 w-10 rounded-full"
            />
          ) : (
            <div className="h-10 w-10" /> {/* Placeholder for alignment */}
          )}
        </div>
      )}
      
      <div className={`relative max-w-[70%] ${isOwnMessage ? 'order-1' : 'order-2'}`}>
        {/* Sender name for group chats */}
        {showAvatar && !isOwnMessage && (
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
            {message.sender.name}
          </div>
        )}
        
        {/* Message bubble */}
        <div
          className={`relative px-4 py-2 rounded-lg message-animation ${
            isOwnMessage
              ? 'bg-primary-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white'
          }`}
        >
          {/* Message content */}
          <div className="text-sm">{renderMessageContent()}</div>
          
          {/* Message time and status */}
          <div className={`flex items-center justify-end mt-1 space-x-1 text-xs ${
            isOwnMessage ? 'text-primary-100' : 'text-gray-500 dark:text-gray-400'
          }`}>
            <span>{formatTime(message.createdAt)}</span>
            
            {/* Read status for own messages */}
            {isOwnMessage && (
              isReadByAll() ? (
                <CheckCircleIcon className="h-3 w-3" />
              ) : (
                <CheckIcon className="h-3 w-3" />
              )
            )}
          </div>
        </div>
        
        {/* Message actions */}
        <div className={`absolute top-0 ${isOwnMessage ? 'left-0 -translate-x-full' : 'right-0 translate-x-full'}`}>
          <Menu as="div" className="relative inline-block text-left">
            <Menu.Button className="p-1 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700">
              <EllipsisHorizontalIcon className="h-5 w-5" />
            </Menu.Button>
            
            <Transition
              enter="transition ease-out duration-100"
              enterFrom="transform opacity-0 scale-95"
              enterTo="transform opacity-100 scale-100"
              leave="transition ease-in duration-75"
              leaveFrom="transform opacity-100 scale-100"
              leaveTo="transform opacity-0 scale-95"
            >
              <Menu.Items className="absolute z-10 mt-2 w-40 origin-top-right rounded-md bg-white dark:bg-gray-800 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                <div className="py-1">
                  <Menu.Item>
                    {({ active }) => (
                      <button
                        className={`${
                          active ? 'bg-gray-100 dark:bg-gray-700' : ''
                        } flex w-full items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-200`}
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                      >
                        <FaceSmileIcon className="h-5 w-5 mr-3 text-gray-400" />
                        React
                      </button>
                    )}
                  </Menu.Item>
                  
                  {isOwnMessage && (
                    <>
                      <Menu.Item>
                        {({ active }) => (
                          <button
                            className={`${
                              active ? 'bg-gray-100 dark:bg-gray-700' : ''
                            } flex w-full items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-200`}
                          >
                            <ArrowPathIcon className="h-5 w-5 mr-3 text-gray-400" />
                            Edit
                          </button>
                        )}
                      </Menu.Item>
                      
                      <Menu.Item>
                        {({ active }) => (
                          <button
                            className={`${
                              active ? 'bg-gray-100 dark:bg-gray-700' : ''
                            } flex w-full items-center px-4 py-2 text-sm text-red-600 dark:text-red-400`}
                          >
                            <TrashIcon className="h-5 w-5 mr-3 text-red-500 dark:text-red-400" />
                            Delete
                          </button>
                        )}
                      </Menu.Item>
                    </>
                  )}
                </div>
              </Menu.Items>
            </Transition>
          </Menu>
        </div>
        
        {/* Emoji picker */}
        {showEmojiPicker && (
          <div className={`absolute z-10 ${isOwnMessage ? 'right-0' : 'left-0'} top-full mt-2`}>
            <div className="shadow-lg rounded-lg overflow-hidden">
              <EmojiPicker
                onEmojiClick={handleEmojiSelect}
                width={300}
                height={350}
              />
            </div>
          </div>
        )}
        
        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
            {getUniqueEmojis().map(emoji => (
              <button
                key={emoji}
                onClick={() => toggleReaction(message._id, emoji)}
                className={`inline-flex items-center px-2 py-1 rounded-full text-xs ${
                  hasUserReacted(emoji)
                    ? 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200'
                    : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'
                } hover:bg-gray-200 dark:hover:bg-gray-600`}
              >
                <span className="mr-1">{emoji}</span>
                <span>{getReactionCount(emoji)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageItem;
