import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as authApi from '@/lib/auth-api';
import * as channelApi from '@/lib/channel-api';
import * as messageApi from '@/lib/message-api';
import * as notificationApi from '@/lib/notification-api';
import * as userApi from '@/lib/user-api';

export function useCurrentUser() {
  return useQuery({
    queryKey: ['currentUser'],
    queryFn: authApi.getCurrentUser,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: userApi.getUsers,
    staleTime: 5 * 60 * 1000,
  });
}

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: channelApi.getChannels,
    staleTime: 30 * 1000,
  });
}

export function useChannel(slug: string) {
  return useQuery({
    queryKey: ['channel', slug],
    queryFn: () => channelApi.getChannel(slug),
    enabled: !!slug,
    staleTime: 30 * 1000,
  });
}

export function useChannelMessages(slug: string) {
  return useQuery({
    queryKey: ['messages', slug],
    queryFn: () => channelApi.getChannelMessages(slug),
    enabled: !!slug,
    staleTime: 0,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: notificationApi.getNotifications,
    staleTime: 30 * 1000,
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, message }: { slug: string; message: string }) =>
      messageApi.sendMessage(slug, message),
    onSuccess: (_, { slug }) => {
      queryClient.invalidateQueries({ queryKey: ['messages', slug] });
    },
  });
}

export function useEditMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ message_id, message }: { message_id: number; message: string }) =>
      messageApi.editMessage(message_id, message),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['messages', data.channel_slug] });
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ message_id, forEveryone }: { message_id: number; forEveryone: boolean }) =>
      forEveryone ? messageApi.deleteForEveryone(message_id) : messageApi.deleteForMe(message_id),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });
}

export function useUploadFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, file, message }: { slug: string; file: File; message?: string }) =>
      messageApi.uploadFile(slug, file, message),
    onSuccess: (_, { slug }) => {
      queryClient.invalidateQueries({ queryKey: ['messages', slug] });
    },
  });
}

export function useCreateChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, description }: { name: string; description: string }) =>
      channelApi.createChannel(name, description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}

export function useEditChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, name, description }: { slug: string; name: string; description: string }) =>
      channelApi.editChannel(slug, name, description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}

export function useDeleteChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => channelApi.deleteChannel(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}

export function useManageChannelUsers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, user_ids, action }: { slug: string; user_ids: number[]; action: 'add' | 'remove' | 'set' }) =>
      channelApi.manageChannelUsers(slug, user_ids, action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}

export function useSendBroadcast() {
  return useMutation({
    mutationFn: ({ message, target, channels, user_ids }: { message: string; target: string; channels?: string[]; user_ids?: number[] }) =>
      channelApi.sendBroadcast(message, target, channels, user_ids),
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notification_id?: number) => notificationApi.markNotificationsRead(notification_id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { email?: string; department?: string; about?: string }) => userApi.updateProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
    },
  });
}
