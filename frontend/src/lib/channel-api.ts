import { api } from './api';
import type { Channel } from '@/types';

export const getChannels = async (): Promise<Channel[]> => {
  const { data } = await api.get<Channel[]>('/api/channels/');
  return data;
};

export const getChannel = async (slug: string): Promise<Channel> => {
  const { data } = await api.get<Channel>(`/api/channels/${slug}/`);
  return data;
};

export const getChannelMessages = async (slug: string) => {
  const { data } = await api.get(`/api/channels/${slug}/messages/`);
  return data;
};

export const createChannel = async (name: string, description: string): Promise<Channel> => {
  const { data } = await api.post<Channel>('/api/channels/create/', { name, description });
  return data;
};

export const editChannel = async (slug: string, name: string, description: string): Promise<Channel> => {
  const { data } = await api.patch<Channel>(`/api/channels/${slug}/edit/`, { name, description });
  return data;
};

export const deleteChannel = async (slug: string): Promise<void> => {
  await api.post(`/api/channels/${slug}/delete/`);
};

export const manageChannelUsers = async (slug: string, user_ids: number[], action: 'add' | 'remove' | 'set'): Promise<Channel> => {
  const { data } = await api.post<Channel>(`/api/channels/${slug}/manage-users/`, { user_ids, action });
  return data;
};

export const getChannelUsers = async (slug: string) => {
  const { data } = await api.get(`/api/channels/${slug}/users/`);
  return data;
};

export const sendBroadcast = async (message: string, target: string, channels?: string[], user_ids?: number[]) => {
  const { data } = await api.post('/api/broadcast/', { message, target, channels, user_ids });
  return data;
};
