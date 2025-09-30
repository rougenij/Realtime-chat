import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '../store/authStore';
import { ExclamationCircleIcon, CheckCircleIcon } from '@heroicons/react/24/outline';

const Profile = () => {
  const { user, updateProfile, changePassword, error, clearError } = useAuthStore();
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  
  // Form for profile update
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors },
  } = useForm({
    defaultValues: {
      name: user?.name || '',
      bio: user?.bio || '',
    },
  });
  
  // Form for password change
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    formState: { errors: passwordErrors },
    watch,
    reset: resetPassword,
  } = useForm();
  
  const newPassword = watch('newPassword', '');
  
  // Handle profile update
  const onProfileSubmit = async (data) => {
    clearError();
    setProfileSuccess(false);
    
    const success = await updateProfile({
      name: data.name,
      bio: data.bio,
    });
    
    if (success) {
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    }
  };
  
  // Handle password change
  const onPasswordSubmit = async (data) => {
    clearError();
    setPasswordSuccess(false);
    
    const success = await changePassword(data.currentPassword, data.newPassword);
    
    if (success) {
      setPasswordSuccess(true);
      resetPassword();
      setTimeout(() => setPasswordSuccess(false), 3000);
    }
  };
  
  // Handle avatar upload
  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Here you would implement the avatar upload logic
    // For now, we'll just simulate it
    setIsUploading(true);
    
    // Simulate API call
    setTimeout(() => {
      setIsUploading(false);
    }, 1500);
  };
  
  // Trigger file input click
  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Profile Settings</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Avatar section */}
        <div className="md:col-span-1">
          <div className="card p-6 flex flex-col items-center">
            <div className="relative">
              <img
                src={user?.avatar || '/default-avatar.png'}
                alt={user?.name || 'User'}
                className="h-32 w-32 rounded-full object-cover"
              />
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-full">
                  <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-white"></div>
                </div>
              )}
            </div>
            
            <button
              type="button"
              onClick={triggerFileInput}
              className="mt-4 btn btn-secondary text-sm"
              disabled={isUploading}
            >
              Change Avatar
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarChange}
              className="hidden"
              accept="image/*"
            />
            
            <div className="mt-4 text-center">
              <h2 className="text-lg font-medium text-gray-900 dark:text-white">
                {user?.name || 'User'}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {user?.email || 'user@example.com'}
              </p>
            </div>
          </div>
        </div>
        
        {/* Profile settings */}
        <div className="md:col-span-2">
          <div className="card p-6 mb-6">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Personal Information
            </h2>
            
            {profileSuccess && (
              <div className="mb-4 p-3 bg-green-100 border border-green-200 text-green-700 dark:bg-green-900/30 dark:border-green-800 dark:text-green-400 rounded-md flex items-center">
                <CheckCircleIcon className="h-5 w-5 mr-2" />
                <span>Profile updated successfully</span>
              </div>
            )}
            
            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-200 text-red-700 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400 rounded-md flex items-center">
                <ExclamationCircleIcon className="h-5 w-5 mr-2" />
                <span>{error}</span>
              </div>
            )}
            
            <form onSubmit={handleProfileSubmit(onProfileSubmit)} className="space-y-4">
              <div>
                <label htmlFor="name" className="label">
                  Full Name
                </label>
                <input
                  id="name"
                  type="text"
                  className={`input ${profileErrors.name ? 'border-red-500 dark:border-red-500' : ''}`}
                  placeholder="Your name"
                  {...registerProfile('name', {
                    required: 'Name is required',
                    minLength: {
                      value: 2,
                      message: 'Name must be at least 2 characters',
                    },
                    maxLength: {
                      value: 50,
                      message: 'Name cannot exceed 50 characters',
                    },
                  })}
                />
                {profileErrors.name && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{profileErrors.name.message}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="bio" className="label">
                  Bio
                </label>
                <textarea
                  id="bio"
                  className={`input ${profileErrors.bio ? 'border-red-500 dark:border-red-500' : ''}`}
                  placeholder="Tell us about yourself"
                  rows="3"
                  {...registerProfile('bio', {
                    maxLength: {
                      value: 200,
                      message: 'Bio cannot exceed 200 characters',
                    },
                  })}
                />
                {profileErrors.bio && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{profileErrors.bio.message}</p>
                )}
              </div>
              
              <div>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
          
          {/* Password change */}
          <div className="card p-6">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Change Password
            </h2>
            
            {passwordSuccess && (
              <div className="mb-4 p-3 bg-green-100 border border-green-200 text-green-700 dark:bg-green-900/30 dark:border-green-800 dark:text-green-400 rounded-md flex items-center">
                <CheckCircleIcon className="h-5 w-5 mr-2" />
                <span>Password changed successfully</span>
              </div>
            )}
            
            <form onSubmit={handlePasswordSubmit(onPasswordSubmit)} className="space-y-4">
              <div>
                <label htmlFor="currentPassword" className="label">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    id="currentPassword"
                    type={showCurrentPassword ? 'text' : 'password'}
                    className={`input pr-10 ${passwordErrors.currentPassword ? 'border-red-500 dark:border-red-500' : ''}`}
                    placeholder="••••••••"
                    {...registerPassword('currentPassword', {
                      required: 'Current password is required',
                    })}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-sm text-gray-500 dark:text-gray-400"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  >
                    {showCurrentPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {passwordErrors.currentPassword && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{passwordErrors.currentPassword.message}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="newPassword" className="label">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    className={`input pr-10 ${passwordErrors.newPassword ? 'border-red-500 dark:border-red-500' : ''}`}
                    placeholder="••••••••"
                    {...registerPassword('newPassword', {
                      required: 'New password is required',
                      minLength: {
                        value: 6,
                        message: 'Password must be at least 6 characters',
                      },
                    })}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-sm text-gray-500 dark:text-gray-400"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {passwordErrors.newPassword && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{passwordErrors.newPassword.message}</p>
                )}
              </div>
              
              <div>
                <label htmlFor="confirmPassword" className="label">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className={`input pr-10 ${passwordErrors.confirmPassword ? 'border-red-500 dark:border-red-500' : ''}`}
                    placeholder="••••••••"
                    {...registerPassword('confirmPassword', {
                      required: 'Please confirm your password',
                      validate: value => value === newPassword || 'Passwords do not match',
                    })}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-sm text-gray-500 dark:text-gray-400"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {passwordErrors.confirmPassword && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{passwordErrors.confirmPassword.message}</p>
                )}
              </div>
              
              <div>
                <button type="submit" className="btn btn-primary">
                  Change Password
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
