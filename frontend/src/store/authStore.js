import { create } from 'zustand';
import axios from 'axios';

export const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem('token'),
  isLoading: false,
  error: null,

  // Check if user is authenticated
  checkAuth: async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      set({ user: null, token: null });
      return;
    }

    try {
      set({ isLoading: true });
      const response = await axios.get('/api/auth/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      set({ user: response.data.user, token, isLoading: false, error: null });
    } catch (error) {
      console.error('Authentication check failed:', error);
      localStorage.removeItem('token');
      set({ user: null, token: null, isLoading: false, error: 'Authentication failed' });
    }
  },

  // Login user
  login: async (email, password) => {
    try {
      set({ isLoading: true, error: null });
      const response = await axios.post('/api/auth/login', { email, password });
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      set({ user, token, isLoading: false, error: null });
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      set({ 
        isLoading: false, 
        error: error.response?.data?.error || 'Login failed. Please check your credentials.'
      });
      return false;
    }
  },

  // Register user
  register: async (userData) => {
    try {
      set({ isLoading: true, error: null });
      const response = await axios.post('/api/auth/register', userData);
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      set({ user, token, isLoading: false, error: null });
      return true;
    } catch (error) {
      console.error('Registration failed:', error);
      set({ 
        isLoading: false, 
        error: error.response?.data?.error || 'Registration failed. Please try again.'
      });
      return false;
    }
  },

  // Logout user
  logout: async () => {
    try {
      const token = get().token;
      if (token) {
        await axios.post('/api/auth/logout', {}, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('token');
      set({ user: null, token: null });
    }
  },

  // Update user profile
  updateProfile: async (profileData) => {
    try {
      set({ isLoading: true, error: null });
      const response = await axios.put('/api/auth/update-profile', profileData, {
        headers: {
          Authorization: `Bearer ${get().token}`,
        },
      });
      set({ user: response.data.user, isLoading: false, error: null });
      return true;
    } catch (error) {
      console.error('Profile update failed:', error);
      set({ 
        isLoading: false, 
        error: error.response?.data?.error || 'Profile update failed. Please try again.'
      });
      return false;
    }
  },

  // Change password
  changePassword: async (currentPassword, newPassword) => {
    try {
      set({ isLoading: true, error: null });
      await axios.put('/api/auth/change-password', 
        { currentPassword, newPassword },
        {
          headers: {
            Authorization: `Bearer ${get().token}`,
          },
        }
      );
      set({ isLoading: false, error: null });
      return true;
    } catch (error) {
      console.error('Password change failed:', error);
      set({ 
        isLoading: false, 
        error: error.response?.data?.error || 'Password change failed. Please try again.'
      });
      return false;
    }
  },

  // Clear errors
  clearError: () => set({ error: null }),
}));
