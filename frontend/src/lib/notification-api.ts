import { api } from './api';
import type { Notification } from '@/types';

export const getNotifications = async () => {
  const { data } = await api.get<{ notifications: Notification[]; unread_count: number }>('/api/notifications/');
  return data;
};

export const markNotificationsRead = async (notification_id?: number): Promise<void> => {
  await api.post('/api/notifications/mark-read/', { notification_id });
};
