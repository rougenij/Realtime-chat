import React from 'react';

const LoadingScreen = () => {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-gray-50 dark:bg-gray-900 z-50">
      <div className="text-center">
        <div className="flex justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 dark:border-primary-400"></div>
        </div>
        <h2 className="mt-4 text-xl font-semibold text-gray-700 dark:text-gray-300">Loading...</h2>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Please wait while we set things up.</p>
      </div>
    </div>
  );
};

export default LoadingScreen;
