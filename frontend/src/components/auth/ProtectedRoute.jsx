import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { useEffect } from 'react';

const ProtectedRoute = () => {
  const { token, user } = useAuthStore();
  const { connectSocket } = useChatStore();

  // Connect to socket when user is authenticated
  useEffect(() => {
    if (token && user) {
      connectSocket(token);
    }
  }, [token, user, connectSocket]);

  // Redirect to login if not authenticated
  if (!token) {
    return <Navigate to="/login" />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
