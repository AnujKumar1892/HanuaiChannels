import { useEffect, useCallback } from 'react';
import { useWsStore } from '@/stores/wsStore';
import { useMessageStore } from '@/stores/messageStore';
import { useNotificationStore } from '@/stores/notificationStore';
import { useChannelStore } from '@/stores/channelStore';
import { useAuthStore } from '@/stores/authStore';
import type { WsMessage } from '@/types';

export function useWebSocket(slug: string) {
  const {
    chatConnection,
    notificationConnection,
    connectChat,
    disconnectChat,
    connectNotification,
    disconnectNotification,
    sendSeen,
  } = useWsStore();

  const { user } = useAuthStore();
  const { addMessage, updateMessage } = useMessageStore();
  const { addNotification, setUnreadCount } = useNotificationStore();
  const { updateChannel } = useChannelStore();

  const handleChatMessage = useCallback(
    (data: WsMessage) => {
      if (!slug) return;

      switch (data.type) {
        case 'message': {
          if (data.message_id && data.sender_id && data.sender) {
            const message = {
              id: data.message_id,
              sender: {
                id: data.sender_id,
                username: data.sender,
                email: '',
                role: 'employee' as const,
                department: null,
                about: null,
                profile_pic_url: null,
                last_seen: null,
              },
              message: data.message || '',
              file_url: data.file_url || null,
              image_url: null,
              channel: 0,
              channel_name: '',
              channel_slug: slug,
              is_edited: false,
              is_delivered: true,
              is_seen: false,
              is_deleted_for_everyone: false,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
            addMessage(slug, message);

            if (data.sender_id !== user?.id) {
              sendSeen(data.message_id);
            }
          }
          break;
        }
        case 'seen': {
          if (data.message_id) {
            updateMessage(slug, data.message_id, { is_seen: true });
          }
          break;
        }
        case 'presence': {
          if (data.action === 'online' && data.user_id) {
            useWsStore.getState().onlineUsers.add(data.user_id);
            useWsStore.setState({ onlineUsers: new Set(useWsStore.getState().onlineUsers) });
          } else if (data.action === 'offline' && data.user_id) {
            useWsStore.getState().onlineUsers.delete(data.user_id);
            useWsStore.setState({ onlineUsers: new Set(useWsStore.getState().onlineUsers) });
          }
          break;
        }
      }
    },
    [slug, user?.id, addMessage, updateMessage, sendSeen]
  );

  const handleNotificationMessage = useCallback(
    (data: WsMessage) => {
      switch (data.type) {
        case 'notification': {
          const notification = {
            id: data.message_id || 0,
            type: (data.ntype as 'message' | 'broadcast' | 'mention' | 'system') || 'message',
            title: data.title || '',
            body: data.body || '',
            channel: null,
            channel_slug: data.channel_slug || null,
            channel_name: data.channel || null,
            sender: data.sender || null,
            is_read: false,
            created_at: new Date().toISOString(),
          };
          addNotification(notification);
          break;
        }
        case 'unread_count': {
          setUnreadCount(data.count || 0);
          break;
        }
      }
    },
    [addNotification, setUnreadCount]
  );

  useEffect(() => {
    if (!slug) return;

    connectChat(slug);

    return () => {
      disconnectChat();
    };
  }, [slug, connectChat, disconnectChat]);

  useEffect(() => {
    connectNotification();

    return () => {
      disconnectNotification();
    };
  }, [connectNotification, disconnectNotification]);

  useEffect(() => {
    if (!chatConnection) return;

    const handler = (event: MessageEvent) => {
      try {
        const data: WsMessage = JSON.parse(event.data);
        handleChatMessage(data);
      } catch (e) {
        console.error('Failed to parse chat message:', e);
      }
    };

    chatConnection.addEventListener('message', handler);
    return () => {
      chatConnection.removeEventListener('message', handler);
    };
  }, [chatConnection, handleChatMessage]);

  useEffect(() => {
    if (!notificationConnection) return;

    const handler = (event: MessageEvent) => {
      try {
        const data: WsMessage = JSON.parse(event.data);
        handleNotificationMessage(data);
      } catch (e) {
        console.error('Failed to parse notification message:', e);
      }
    };

    notificationConnection.addEventListener('message', handler);
    return () => {
      notificationConnection.removeEventListener('message', handler);
    };
  }, [notificationConnection, handleNotificationMessage]);

  return {
    sendMessage: (data: Record<string, unknown>) => useWsStore.getState().sendMessage(data),
    sendTyping: (is_typing: boolean) => {
      if (user) {
        useWsStore.getState().sendTyping(user.username, user.id, is_typing);
      }
    },
    sendSeen: (message_id: number) => sendSeen(message_id),
  };
}
