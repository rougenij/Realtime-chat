import { useState } from 'react';
import { 
  EllipsisHorizontalIcon, 
  Bars3Icon,
  UserGroupIcon,
  UserIcon,
  InformationCircleIcon,
  UserPlusIcon,
  ArrowRightOnRectangleIcon,
  TrashIcon
} from '@heroicons/react/24/outline';
import { Menu, Transition } from '@headlessui/react';
import ChatInfoModal from './ChatInfoModal.jsx';

const ChatHeader = ({ chat, currentUserId, onToggleSidebar, isMobileSidebarOpen }) => {
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  
  // Get chat display name
  const getChatName = () => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.name || 'Unknown User';
    }
    return chat.name;
  };
  
  // Get chat avatar
  const getChatAvatar = () => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.avatar || '/default-avatar.png';
    }
    return chat.avatar || '/default-group-avatar.png';
  };
  
  // Check if user is online
  const isUserOnline = () => {
    if (chat.chatType === 'direct') {
      const otherParticipant = chat.participants.find(p => p._id !== currentUserId);
      return otherParticipant?.isOnline || false;
    }
    return false;
  };
  
  // Check if user is admin of group chat
  const isUserAdmin = () => {
    if (chat.chatType !== 'group') return false;
    return chat.admins?.some(adminId => adminId === currentUserId);
  };
  
  // Get participants count
  const getParticipantsCount = () => {
    return chat.participants?.length || 0;
  };

  return (
    <>
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between">
        <div className="flex items-center">
          <button
            className="md:hidden mr-2 p-1 rounded-full text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            onClick={onToggleSidebar}
            aria-label={isMobileSidebarOpen ? "Close sidebar" : "Open sidebar"}
          >
            <Bars3Icon className="h-6 w-6" />
          </button>
          
          <div className="relative flex-shrink-0">
            <img
              src={getChatAvatar()}
              alt={getChatName()}
              className="h-10 w-10 rounded-full object-cover"
            />
            {chat.chatType === 'direct' && (
              <span className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                isUserOnline()
                  ? 'bg-green-400'
                  : 'bg-gray-300'
              }`}></span>
            )}
          </div>
          
          <div className="ml-3">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white">
              {getChatName()}
            </h2>
            <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
              {chat.chatType === 'direct' ? (
                <>
                  <UserIcon className="h-3 w-3 mr-1" />
                  <span>{isUserOnline() ? 'Online' : 'Offline'}</span>
                </>
              ) : (
                <>
                  <UserGroupIcon className="h-3 w-3 mr-1" />
                  <span>{getParticipantsCount()} participants</span>
                </>
              )}
            </div>
          </div>
        </div>
        
        <Menu as="div" className="relative">
          <Menu.Button className="p-2 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700">
            <EllipsisHorizontalIcon className="h-6 w-6" />
          </Menu.Button>
          
          <Transition
            enter="transition ease-out duration-100"
            enterFrom="transform opacity-0 scale-95"
            enterTo="transform opacity-100 scale-100"
            leave="transition ease-in duration-75"
            leaveFrom="transform opacity-100 scale-100"
            leaveTo="transform opacity-0 scale-95"
          >
            <Menu.Items className="absolute right-0 mt-2 w-48 origin-top-right rounded-md bg-white dark:bg-gray-800 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none divide-y divide-gray-100 dark:divide-gray-700">
              <div className="py-1">
                <Menu.Item>
                  {({ active }) => (
                    <button
                      className={`${
                        active ? 'bg-gray-100 dark:bg-gray-700' : ''
                      } flex w-full items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-200`}
                      onClick={() => setIsInfoModalOpen(true)}
                    >
                      <InformationCircleIcon className="h-5 w-5 mr-3 text-gray-400" />
                      View Info
                    </button>
                  )}
                </Menu.Item>
                
                {chat.chatType === 'group' && isUserAdmin() && (
                  <Menu.Item>
                    {({ active }) => (
                      <button
                        className={`${
                          active ? 'bg-gray-100 dark:bg-gray-700' : ''
                        } flex w-full items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-200`}
                      >
                        <UserPlusIcon className="h-5 w-5 mr-3 text-gray-400" />
                        Add Participants
                      </button>
                    )}
                  </Menu.Item>
                )}
              </div>
              
              <div className="py-1">
                <Menu.Item>
                  {({ active }) => (
                    <button
                      className={`${
                        active ? 'bg-gray-100 dark:bg-gray-700' : ''
                      } flex w-full items-center px-4 py-2 text-sm text-red-600 dark:text-red-400`}
                    >
                      {chat.chatType === 'group' ? (
                        <>
                          <ArrowRightOnRectangleIcon className="h-5 w-5 mr-3 text-red-500 dark:text-red-400" />
                          Leave Group
                        </>
                      ) : (
                        <>
                          <TrashIcon className="h-5 w-5 mr-3 text-red-500 dark:text-red-400" />
                          Delete Chat
                        </>
                      )}
                    </button>
                  )}
                </Menu.Item>
              </div>
            </Menu.Items>
          </Transition>
        </Menu>
      </div>
      
      {/* Chat info modal */}
      <ChatInfoModal
        isOpen={isInfoModalOpen}
        onClose={() => setIsInfoModalOpen(false)}
        chat={chat}
        currentUserId={currentUserId}
      />
    </>
  );
};

export default ChatHeader;
