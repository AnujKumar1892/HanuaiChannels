import { create } from 'zustand';
import type { User } from '@/types';
import { login as apiLogin, logout as apiLogout, getCurrentUser } from '@/lib/auth-api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  login: async (username: string, password: string) => {
    const { user } = await apiLogin(username, password);
    set({ user, isAuthenticated: true });
  },
  logout: async () => {
    await apiLogout();
    set({ user: null, isAuthenticated: false });
  },
  checkAuth: async () => {
    try {
      const user = await getCurrentUser();
      set({ user, isAuthenticated: true });
    } catch {
      set({ user: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  },
  setUser: (user) => set({ user }),
}));
