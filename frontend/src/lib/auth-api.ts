import { api } from './api';
import type { AuthResponse, User } from '@/types';

export const login = async (username: string, password: string): Promise<AuthResponse> => {
  const { data } = await api.post<AuthResponse>('/api/auth/login/', { username, password });
  localStorage.setItem('access_token', data.access_token);
  localStorage.setItem('refresh_token', data.refresh_token);
  return data;
};

export const logout = async (): Promise<void> => {
  try {
    await api.post('/api/auth/logout/');
  } finally {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  }
};

export const getCurrentUser = async (): Promise<User> => {
  const { data } = await api.get<User>('/api/auth/me/');
  return data;
};
