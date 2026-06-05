import { create } from 'zustand';
import type { WsMessage } from '@/types';

interface WsState {
  chatConnection: WebSocket | null;
  notificationConnection: WebSocket | null;
  onlineUsers: Set<number>;
  typingUsers: Map<string, string[]>;
  connectChat: (slug: string) => void;
  disconnectChat: () => void;
  connectNotification: () => void;
  disconnectNotification: () => void;
  sendMessage: (data: Record<string, unknown>) => void;
  sendTyping: (sender: string, sender_id: number, is_typing: boolean) => void;
  sendSeen: (message_id: number) => void;
  setOnlineUsers: (users: Set<number>) => void;
  setTypingUsers: (channelSlug: string, users: string[]) => void;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const WS_BASE_URL = API_BASE_URL.replace('http', 'ws');

export const useWsStore = create<WsState>((set, get) => ({
  chatConnection: null,
  notificationConnection: null,
  onlineUsers: new Set(),
  typingUsers: new Map(),
  connectChat: (slug: string) => {
    const existing = get().chatConnection;
    if (existing) existing.close();

    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    const wsUrl = `${WS_BASE_URL}/ws/chat/${slug}/`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      set({ chatConnection: ws });
    };

    ws.onclose = () => {
      set({ chatConnection: null });
      setTimeout(() => get().connectChat(slug), 3000);
    };

    ws.onerror = (error) => {
      console.error('Chat WebSocket error:', error);
    };

    set({ chatConnection: ws });
  },
  disconnectChat: () => {
    const ws = get().chatConnection;
    if (ws) {
      ws.onclose = null;
      ws.close();
      set({ chatConnection: null });
    }
  },
  connectNotification: () => {
    const existing = get().notificationConnection;
    if (existing) existing.close();

    const wsUrl = `${WS_BASE_URL}/ws/notifications/`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      set({ notificationConnection: ws });
    };

    ws.onclose = () => {
      set({ notificationConnection: null });
      setTimeout(() => get().connectNotification(), 3000);
    };

    set({ notificationConnection: ws });
  },
  disconnectNotification: () => {
    const ws = get().notificationConnection;
    if (ws) {
      ws.onclose = null;
      ws.close();
      set({ notificationConnection: null });
    }
  },
  sendMessage: (data) => {
    const ws = get().chatConnection;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  },
  sendTyping: (sender, sender_id, is_typing) => {
    get().sendMessage({ type: 'typing', sender, sender_id, is_typing });
  },
  sendSeen: (message_id) => {
    get().sendMessage({ type: 'seen', message_id });
  },
  setOnlineUsers: (users) => set({ onlineUsers: users }),
  setTypingUsers: (channelSlug, users) =>
    set((state) => {
      const newMap = new Map(state.typingUsers);
      newMap.set(channelSlug, users);
      return { typingUsers: newMap };
    }),
}));
