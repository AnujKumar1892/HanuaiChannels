import { create } from 'zustand';
import type { ChatMessage } from '@/types';

interface MessageState {
  messagesByChannel: Record<string, ChatMessage[]>;
  isLoading: Record<string, boolean>;
  setMessages: (channelSlug: string, messages: ChatMessage[]) => void;
  addMessage: (channelSlug: string, message: ChatMessage) => void;
  updateMessage: (channelSlug: string, messageId: number, updates: Partial<ChatMessage>) => void;
  removeMessage: (channelSlug: string, messageId: number) => void;
  setLoading: (channelSlug: string, loading: boolean) => void;
}

export const useMessageStore = create<MessageState>((set) => ({
  messagesByChannel: {},
  isLoading: {},
  setMessages: (channelSlug, messages) =>
    set((state) => ({
      messagesByChannel: { ...state.messagesByChannel, [channelSlug]: messages },
    })),
  addMessage: (channelSlug, message) =>
    set((state) => ({
      messagesByChannel: {
        ...state.messagesByChannel,
        [channelSlug]: [...(state.messagesByChannel[channelSlug] || []), message],
      },
    })),
  updateMessage: (channelSlug, messageId, updates) =>
    set((state) => ({
      messagesByChannel: {
        ...state.messagesByChannel,
        [channelSlug]: (state.messagesByChannel[channelSlug] || []).map((msg) =>
          msg.id === messageId ? { ...msg, ...updates } : msg
        ),
      },
    })),
  removeMessage: (channelSlug, messageId) =>
    set((state) => ({
      messagesByChannel: {
        ...state.messagesByChannel,
        [channelSlug]: (state.messagesByChannel[channelSlug] || []).filter((msg) => msg.id !== messageId),
      },
    })),
  setLoading: (channelSlug, loading) =>
    set((state) => ({
      isLoading: { ...state.isLoading, [channelSlug]: loading },
    })),
}));
