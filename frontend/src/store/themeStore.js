import { create } from 'zustand';

export const useThemeStore = create((set) => ({
  theme: localStorage.getItem('theme') || 'light',
  
  // Initialize theme based on user preference or system preference
  initTheme: () => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      set({ theme: savedTheme });
    } else {
      // Check system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initialTheme = prefersDark ? 'dark' : 'light';
      localStorage.setItem('theme', initialTheme);
      set({ theme: initialTheme });
    }
  },
  
  // Toggle theme between light and dark
  toggleTheme: () => {
    set((state) => {
      const newTheme = state.theme === 'light' ? 'dark' : 'light';
      localStorage.setItem('theme', newTheme);
      return { theme: newTheme };
    });
  },
  
  // Set specific theme
  setTheme: (theme) => {
    localStorage.setItem('theme', theme);
    set({ theme });
  },
}));
