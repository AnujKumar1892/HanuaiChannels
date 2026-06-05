import { api } from './api';
import type { User } from '@/types';

export const getUsers = async (): Promise<User[]> => {
  const { data } = await api.get<User[]>('/api/auth/users/');
  return data;
};

export const updateProfile = async (data: { email?: string; department?: string; about?: string }): Promise<User> => {
  const { data: result } = await api.patch<User>('/api/auth/me/update/', data);
  return result;
};

export const uploadProfilePic = async (file: File): Promise<User> => {
  const formData = new FormData();
  formData.append('profile_pic', file);
  const { data } = await api.post<User>('/api/auth/me/update/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};
