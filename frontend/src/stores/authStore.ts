import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User } from '@/services/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      
      setAuth: (user, token) => {
        localStorage.setItem('access_token', token);
        set({ user, token, isAuthenticated: true });
      },
      
      logout: () => {
        localStorage.removeItem('access_token');
        set({ user: null, token: null, isAuthenticated: false });
      },
    }),
    {
      name: 'ggpanel-auth-storage',
      onRehydrateStorage: () => (state) => {
        // Ensure token in localStorage matches store state
        if (state) {
          const token = localStorage.getItem('access_token');
          if (token && !state.isAuthenticated) {
            state.isAuthenticated = true;
            state.token = token;
          }
        }
      },
    }
  )
);

