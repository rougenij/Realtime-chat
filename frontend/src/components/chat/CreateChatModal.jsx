import { Fragment, useState, useEffect } from 'react';
import { Dialog, Transition, Listbox } from '@headlessui/react';
import { useNavigate } from 'react-router-dom';
import { 
  XMarkIcon, 
  UserIcon, 
  UserGroupIcon,
  CheckIcon,
  ChevronUpDownIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline';
import { useChatStore } from '../../store/chatStore';
import axios from 'axios';

const CreateChatModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { fetchOrCreateDirectChat, createGroupChat } = useChatStore();
  
  const [chatType, setChatType] = useState('direct');
  const [users, setUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Fetch users when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchUsers();
    }
  }, [isOpen]);
  
  // Fetch users from API
  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      setError('');
      
      const response = await axios.get('/api/users', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      
      setUsers(response.data.users);
      setIsLoading(false);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError('Failed to load users. Please try again.');
      setIsLoading(false);
    }
  };
  
  // Filter users based on search term
  const filteredUsers = users.filter(user => {
    if (!searchTerm) return true;
    return user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
           user.email.toLowerCase().includes(searchTerm.toLowerCase());
  });
  
  // Handle chat creation
  const handleCreateChat = async () => {
    try {
      setIsLoading(true);
      setError('');
      
      if (chatType === 'direct') {
        if (selectedUsers.length !== 1) {
          setError('Please select one user for direct chat');
          setIsLoading(false);
          return;
        }
        
        const chat = await fetchOrCreateDirectChat(selectedUsers[0]._id);
        if (chat) {
          onClose();
          navigate(`/chat/${chat._id}`);
        }
      } else {
        // Group chat
        if (selectedUsers.length < 1) {
          setError('Please select at least one user for group chat');
          setIsLoading(false);
          return;
        }
        
        if (!groupName.trim()) {
          setError('Please enter a group name');
          setIsLoading(false);
          return;
        }
        
        const chatData = {
          name: groupName.trim(),
          participants: selectedUsers.map(user => user._id),
          description: groupDescription.trim() || undefined
        };
        
        const chat = await createGroupChat(chatData);
        if (chat) {
          onClose();
          navigate(`/chat/${chat._id}`);
        }
      }
      
      setIsLoading(false);
    } catch (err) {
      console.error('Error creating chat:', err);
      setError('Failed to create chat. Please try again.');
      setIsLoading(false);
    }
  };
  
  // Handle user selection
  const toggleUserSelection = (user) => {
    if (chatType === 'direct') {
      setSelectedUsers([user]);
    } else {
      // For group chat, toggle selection
      const isSelected = selectedUsers.some(u => u._id === user._id);
      if (isSelected) {
        setSelectedUsers(selectedUsers.filter(u => u._id !== user._id));
      } else {
        setSelectedUsers([...selectedUsers, user]);
      }
    }
  };
  
  // Reset form when modal closes
  const handleClose = () => {
    setChatType('direct');
    setSelectedUsers([]);
    setGroupName('');
    setGroupDescription('');
    setSearchTerm('');
    setError('');
    onClose();
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={handleClose}>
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
                    Create New Chat
                  </Dialog.Title>
                  <button
                    type="button"
                    className="rounded-md bg-white dark:bg-gray-800 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none"
                    onClick={handleClose}
                  >
                    <span className="sr-only">Close</span>
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4">
                  {/* Chat type selector */}
                  <div className="flex space-x-4 mb-4">
                    <button
                      type="button"
                      className={`flex-1 py-2 px-4 rounded-md flex items-center justify-center ${
                        chatType === 'direct'
                          ? 'bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-300'
                          : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                      }`}
                      onClick={() => setChatType('direct')}
                    >
                      <UserIcon className="h-5 w-5 mr-2" />
                      Direct Message
                    </button>
                    <button
                      type="button"
                      className={`flex-1 py-2 px-4 rounded-md flex items-center justify-center ${
                        chatType === 'group'
                          ? 'bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-300'
                          : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                      }`}
                      onClick={() => setChatType('group')}
                    >
                      <UserGroupIcon className="h-5 w-5 mr-2" />
                      Group Chat
                    </button>
                  </div>
                  
                  {/* Group chat fields */}
                  {chatType === 'group' && (
                    <div className="space-y-4 mb-4">
                      <div>
                        <label htmlFor="groupName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Group Name *
                        </label>
                        <input
                          type="text"
                          id="groupName"
                          className="input"
                          placeholder="Enter group name"
                          value={groupName}
                          onChange={(e) => setGroupName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label htmlFor="groupDescription" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Description (optional)
                        </label>
                        <textarea
                          id="groupDescription"
                          className="input"
                          placeholder="Enter group description"
                          rows="2"
                          value={groupDescription}
                          onChange={(e) => setGroupDescription(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                  
                  {/* User search */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {chatType === 'direct' ? 'Select User' : 'Add Participants'}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        className="input pl-10"
                        placeholder="Search users..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                  </div>
                  
                  {/* Error message */}
                  {error && (
                    <div className="mb-4 p-3 bg-red-100 border border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400 rounded-md text-sm">
                      {error}
                    </div>
                  )}
                  
                  {/* User list */}
                  <div className="max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-md">
                    {isLoading ? (
                      <div className="flex justify-center items-center py-4">
                        <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary-600 dark:border-primary-400"></div>
                      </div>
                    ) : filteredUsers.length > 0 ? (
                      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                        {filteredUsers.map(user => (
                          <li 
                            key={user._id}
                            className="py-2 px-3 hover:bg-gray-50 dark:hover:bg-gray-750 cursor-pointer"
                            onClick={() => toggleUserSelection(user)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center">
                                <div className="relative">
                                  <img
                                    src={user.avatar || '/default-avatar.png'}
                                    alt={user.name}
                                    className="h-8 w-8 rounded-full object-cover"
                                  />
                                  <span className={`absolute bottom-0 right-0 block h-2 w-2 rounded-full ring-1 ring-white ${
                                    user.isOnline
                                      ? 'bg-green-400'
                                      : 'bg-gray-300'
                                  }`}></span>
                                </div>
                                <div className="ml-3">
                                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                                    {user.name}
                                  </p>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {user.email}
                                  </p>
                                </div>
                              </div>
                              
                              {/* Selection indicator */}
                              {selectedUsers.some(u => u._id === user._id) && (
                                <CheckIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="py-4 text-center text-gray-500 dark:text-gray-400">
                        No users found
                      </div>
                    )}
                  </div>
                  
                  {/* Selected users count */}
                  <div className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                    {selectedUsers.length > 0 ? (
                      <span>
                        {selectedUsers.length} user{selectedUsers.length > 1 ? 's' : ''} selected
                      </span>
                    ) : (
                      <span>No users selected</span>
                    )}
                  </div>
                  
                  {/* Action buttons */}
                  <div className="mt-6 flex justify-end space-x-3">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleClose}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleCreateChat}
                      disabled={isLoading || (chatType === 'direct' && selectedUsers.length !== 1) || (chatType === 'group' && (!groupName || selectedUsers.length < 1))}
                    >
                      {isLoading ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Creating...
                        </>
                      ) : (
                        'Create Chat'
                      )}
                    </button>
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

export default CreateChatModal;
