import { create } from 'zustand';
import api from '@/lib/api';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import type { UserPublic, AuthResponseDto } from '@honzivatel/shared/types/index.js';

interface AuthState {
  user: UserPublic | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, username: string, password: string) => Promise<void>;
  loginAsGuest: (username: string) => Promise<void>;
  logout: () => Promise<void>;
  loadFromStorage: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('auth_token'),
  loading: false,
  error: null,

  loadFromStorage() {
    const token = localStorage.getItem('auth_token');
    const userStr = localStorage.getItem('auth_user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as UserPublic;
        set({ token, user });
        connectSocket(token);
      } catch {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
      }
    }
  },

  async login(email, password) {
    set({ loading: true, error: null });
    try {
      const res = await api.post<AuthResponseDto>('/auth/login', { email, password });
      const { token, user } = res.data;
      localStorage.setItem('auth_token', token);
      localStorage.setItem('auth_user', JSON.stringify(user));
      connectSocket(token);
      set({ token, user, loading: false });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? 'Login failed';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  async register(email, username, password) {
    set({ loading: true, error: null });
    try {
      const res = await api.post<AuthResponseDto>('/auth/register', { email, username, password });
      const { token, user } = res.data;
      localStorage.setItem('auth_token', token);
      localStorage.setItem('auth_user', JSON.stringify(user));
      connectSocket(token);
      set({ token, user, loading: false });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? 'Registration failed';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  async loginAsGuest(username) {
    set({ loading: true, error: null });
    try {
      const res = await api.post<AuthResponseDto>('/auth/guest', { username });
      const { token, user } = res.data;
      localStorage.setItem('auth_token', token);
      localStorage.setItem('auth_user', JSON.stringify(user));
      connectSocket(token);
      set({ token, user, loading: false });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? 'Guest login failed';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  async logout() {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    disconnectSocket();
    set({ token: null, user: null });
  },
}));
