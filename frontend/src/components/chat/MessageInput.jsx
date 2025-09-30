import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../../store/chatStore';
import { 
  PaperAirplaneIcon, 
  PaperClipIcon,
  FaceSmileIcon,
  PhotoIcon,
  DocumentIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import EmojiPicker from 'emoji-picker-react';

const MessageInput = ({ chatId }) => {
  const { sendMessage, uploadFile, sendTypingStatus } = useChatStore();
  const [message, setMessage] = useState('');
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  
  // Handle typing status
  useEffect(() => {
    let typingTimeout;
    
    if (message) {
      sendTypingStatus(true);
      
      // Clear typing status after 3 seconds of inactivity
      typingTimeout = setTimeout(() => {
        sendTypingStatus(false);
      }, 3000);
    } else {
      sendTypingStatus(false);
    }
    
    return () => {
      if (typingTimeout) clearTimeout(typingTimeout);
      sendTypingStatus(false);
    };
  }, [message, sendTypingStatus]);
  
  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [message]);
  
  // Handle message submission
  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (selectedFile) {
      handleFileUpload();
      return;
    }
    
    if (message.trim()) {
      sendMessage(message.trim());
      setMessage('');
      
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };
  
  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setSelectedFile(file);
    
    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setFilePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };
  
  // Handle file upload
  const handleFileUpload = async () => {
    if (!selectedFile) return;
    
    await uploadFile(selectedFile, message.trim());
    
    // Reset state
    setSelectedFile(null);
    setFilePreview(null);
    setMessage('');
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };
  
  // Handle emoji selection
  const handleEmojiSelect = (emojiData) => {
    setMessage(prev => prev + emojiData.emoji);
    setIsEmojiPickerOpen(false);
    
    // Focus textarea after emoji selection
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };
  
  // Cancel file selection
  const handleCancelFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };
  
  // Handle keyboard shortcuts
  const handleKeyDown = (e) => {
    // Send message on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };
  
  // Get file icon and name for preview
  const getFileInfo = () => {
    if (!selectedFile) return { icon: null, name: '' };
    
    let icon;
    if (selectedFile.type.startsWith('image/')) {
      icon = <PhotoIcon className="h-5 w-5 text-blue-500" />;
    } else {
      icon = <DocumentIcon className="h-5 w-5 text-blue-500" />;
    }
    
    return {
      icon,
      name: selectedFile.name,
      size: `${Math.round(selectedFile.size / 1024)} KB`
    };
  };
  
  const fileInfo = getFileInfo();

  return (
    <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4">
      {/* File preview */}
      {selectedFile && (
        <div className="mb-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              {filePreview ? (
                <img 
                  src={filePreview} 
                  alt="Preview" 
                  className="h-16 w-16 object-cover rounded"
                />
              ) : (
                <div className="h-10 w-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                  {fileInfo.icon}
                </div>
              )}
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-xs">
                  {fileInfo.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {fileInfo.size}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCancelFile}
              className="p-1 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700"
              aria-label="Remove file"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="flex items-end space-x-2">
        {/* Emoji picker button */}
        <button
          type="button"
          onClick={() => setIsEmojiPickerOpen(!isEmojiPickerOpen)}
          className="p-2 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700"
          aria-label="Add emoji"
        >
          <FaceSmileIcon className="h-6 w-6" />
        </button>
        
        {/* File attachment button */}
        <label className="p-2 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700 cursor-pointer">
          <PaperClipIcon className="h-6 w-6" />
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          />
        </label>
        
        {/* Message input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="w-full rounded-lg border border-gray-300 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white py-2 px-4 resize-none"
            rows="1"
          />
          
          {/* Emoji picker */}
          {isEmojiPickerOpen && (
            <div className="absolute bottom-full mb-2 left-0">
              <div className="shadow-lg rounded-lg overflow-hidden">
                <EmojiPicker
                  onEmojiClick={handleEmojiSelect}
                  width={300}
                  height={350}
                />
              </div>
            </div>
          )}
        </div>
        
        {/* Send button */}
        <button
          type="submit"
          className="p-2 rounded-full bg-primary-600 text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:bg-primary-700 dark:hover:bg-primary-600"
          aria-label="Send message"
        >
          <PaperAirplaneIcon className="h-6 w-6" />
        </button>
      </form>
    </div>
  );
};

export default MessageInput;
