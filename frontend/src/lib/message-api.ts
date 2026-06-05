import { api } from './api';
import type { ChatMessage } from '@/types';

export const sendMessage = async (slug: string, message: string): Promise<ChatMessage> => {
  const { data } = await api.post<ChatMessage>(`/api/channels/${slug}/messages/create/`, { message });
  return data;
};

export const editMessage = async (message_id: number, message: string): Promise<ChatMessage> => {
  const { data } = await api.patch<ChatMessage>(`/api/messages/${message_id}/edit/`, { message });
  return data;
};

export const deleteForMe = async (message_id: number): Promise<void> => {
  await api.post(`/api/messages/${message_id}/delete-for-me/`);
};

export const deleteForEveryone = async (message_id: number): Promise<void> => {
  await api.post(`/api/messages/${message_id}/delete-for-everyone/`);
};

export const uploadFile = async (slug: string, file: File, message?: string) => {
  const formData = new FormData();
  formData.append('file', file);
  if (message) formData.append('message', message);
  const { data } = await api.post(`/api/channels/${slug}/upload/`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getMessageHistory = async (params?: { channel?: string; search?: string; days?: string }) => {
  const { data } = await api.get('/api/messages/history/', { params });
  return data;
};
