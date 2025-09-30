import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useChatStore } from '../store/chatStore';
import { useAuthStore } from '../store/authStore';
import ChatSidebar from '../components/chat/ChatSidebar.jsx';
import ChatHeader from '../components/chat/ChatHeader.jsx';
import MessageList from '../components/chat/MessageList.jsx';
import MessageInput from '../components/chat/MessageInput.jsx';
import CreateChatModal from '../components/chat/CreateChatModal.jsx';
import { PlusIcon } from '@heroicons/react/24/outline';

const Chat = () => {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { 
    chats, 
    activeChat, 
    setActiveChat, 
    fetchChats, 
    isLoading, 
    error 
  } = useChatStore();
  
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isCreateChatModalOpen, setIsCreateChatModalOpen] = useState(false);
  
  // Fetch chats on component mount
  useEffect(() => {
    fetchChats();
  }, [fetchChats]);
  
  // Set active chat when chatId changes
  useEffect(() => {
    if (chatId && chats.length > 0) {
      setActiveChat(chatId);
    }
  }, [chatId, chats, setActiveChat]);
  
  // Handle chat selection
  const handleChatSelect = (selectedChatId) => {
    navigate(`/chat/${selectedChatId}`);
    setIsMobileSidebarOpen(false);
  };
  
  // Handle new chat creation
  const handleCreateChat = () => {
    setIsCreateChatModalOpen(true);
  };

  return (
    <div className="h-[calc(100vh-13rem)] flex rounded-lg overflow-hidden shadow-lg">
      {/* Chat sidebar */}
      <div className={`
        ${isMobileSidebarOpen ? 'block' : 'hidden'} 
        md:block md:w-1/3 lg:w-1/4 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700
      `}>
        <ChatSidebar 
          chats={chats} 
          activeChat={activeChat} 
          onChatSelect={handleChatSelect}
          onCreateChat={handleCreateChat}
          currentUserId={user?._id}
        />
      </div>
      
      {/* Chat content */}
      <div className="flex-1 flex flex-col">
        {activeChat ? (
          <>
            <ChatHeader 
              chat={activeChat} 
              currentUserId={user?._id}
              onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              isMobileSidebarOpen={isMobileSidebarOpen}
            />
            
            <MessageList 
              chatId={activeChat._id} 
              currentUserId={user?._id}
            />
            
            <MessageInput chatId={activeChat._id} />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-4 bg-gray-50 dark:bg-gray-900">
            <div className="text-center">
              <div className="mx-auto h-16 w-16 rounded-full bg-primary-100 dark:bg-primary-900 flex items-center justify-center">
                <PlusIcon className="h-8 w-8 text-primary-600 dark:text-primary-400" />
              </div>
              <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No chat selected</h3>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                Select a chat from the sidebar or create a new one
              </p>
              <button
                onClick={handleCreateChat}
                className="mt-4 btn btn-primary"
              >
                Start a new chat
              </button>
            </div>
          </div>
        )}
      </div>
      
      {/* Create chat modal */}
      <CreateChatModal
        isOpen={isCreateChatModalOpen}
        onClose={() => setIsCreateChatModalOpen(false)}
      />
    </div>
  );
};

export default Chat;
