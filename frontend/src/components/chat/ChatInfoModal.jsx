import { Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { XMarkIcon, UserGroupIcon, UserIcon } from '@heroicons/react/24/outline';
import { format } from 'date-fns';

const ChatInfoModal = ({ isOpen, onClose, chat, currentUserId }) => {
  if (!chat) return null;
  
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
  
  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '';
    return format(new Date(dateString), 'MMMM d, yyyy');
  };
  
  // Check if user is admin of group chat
  const isUserAdmin = (userId) => {
    if (chat.chatType !== 'group') return false;
    return chat.admins?.some(adminId => adminId === userId);
  };
  
  // Check if user is creator of group chat
  const isUserCreator = (userId) => {
    if (chat.chatType !== 'group') return false;
    return chat.creator === userId;
  };
  
  // Check if user is online
  const isUserOnline = (user) => {
    return user?.isOnline || false;
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-25 dark:bg-opacity-50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                <div className="flex justify-between items-start">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-medium leading-6 text-gray-900 dark:text-white"
                  >
                    Chat Information
                  </Dialog.Title>
                  <button
                    type="button"
                    className="rounded-md bg-white dark:bg-gray-800 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none"
                    onClick={onClose}
                  >
                    <span className="sr-only">Close</span>
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4">
                  <div className="flex flex-col items-center">
                    <img
                      src={getChatAvatar()}
                      alt={getChatName()}
                      className="h-24 w-24 rounded-full object-cover"
                    />
                    <h4 className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">
                      {getChatName()}
                    </h4>
                    <div className="flex items-center mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {chat.chatType === 'direct' ? (
                        <>
                          <UserIcon className="h-4 w-4 mr-1" />
                          <span>Direct Message</span>
                        </>
                      ) : (
                        <>
                          <UserGroupIcon className="h-4 w-4 mr-1" />
                          <span>Group Chat</span>
                        </>
                      )}
                    </div>
                    
                    {chat.chatType === 'group' && chat.description && (
                      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 text-center">
                        {chat.description}
                      </p>
                    )}
                    
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      Created on {formatDate(chat.createdAt)}
                    </p>
                  </div>

                  <div className="mt-6">
                    <h5 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                      {chat.chatType === 'group' ? 'Participants' : 'User Information'}
                    </h5>
                    
                    <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                      {chat.participants.map(participant => (
                        <li key={participant._id} className="py-3 flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="relative">
                              <img
                                src={participant.avatar || '/default-avatar.png'}
                                alt={participant.name}
                                className="h-10 w-10 rounded-full object-cover"
                              />
                              <span className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                                isUserOnline(participant)
                                  ? 'bg-green-400'
                                  : 'bg-gray-300'
                              }`}></span>
                            </div>
                            <div className="ml-3">
                              <p className="text-sm font-medium text-gray-900 dark:text-white">
                                {participant.name}
                                {participant._id === currentUserId && ' (You)'}
                              </p>
                              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                                {isUserOnline(participant) ? 'Online' : 'Offline'}
                                
                                {chat.chatType === 'group' && (
                                  <>
                                    {isUserCreator(participant._id) && (
                                      <span className="ml-2 px-1.5 py-0.5 bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200 rounded text-xs">
                                        Creator
                                      </span>
                                    )}
                                    
                                    {isUserAdmin(participant._id) && !isUserCreator(participant._id) && (
                                      <span className="ml-2 px-1.5 py-0.5 bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 rounded text-xs">
                                        Admin
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          
                          {chat.chatType === 'group' && isUserAdmin(currentUserId) && participant._id !== currentUserId && (
                            <button
                              type="button"
                              className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                            >
                              {isUserAdmin(participant._id) ? 'Remove admin' : 'Make admin'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

export default ChatInfoModal;
