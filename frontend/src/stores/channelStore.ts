import { create } from 'zustand';
import type { Channel } from '@/types';

interface ChannelState {
  channels: Channel[];
  activeChannel: Channel | null;
  isLoading: boolean;
  setChannels: (channels: Channel[]) => void;
  setActiveChannel: (channel: Channel | null) => void;
  updateChannel: (slug: string, updates: Partial<Channel>) => void;
  addChannel: (channel: Channel) => void;
  removeChannel: (slug: string) => void;
}

export const useChannelStore = create<ChannelState>((set) => ({
  channels: [],
  activeChannel: null,
  isLoading: false,
  setChannels: (channels) => set({ channels }),
  setActiveChannel: (channel) => set({ activeChannel: channel }),
  updateChannel: (slug, updates) =>
    set((state) => ({
      channels: state.channels.map((ch) => (ch.slug === slug ? { ...ch, ...updates } : ch)),
      activeChannel: state.activeChannel?.slug === slug ? { ...state.activeChannel, ...updates } : state.activeChannel,
    })),
  addChannel: (channel) => set((state) => ({ channels: [...state.channels, channel] })),
  removeChannel: (slug) =>
    set((state) => ({
      channels: state.channels.filter((ch) => ch.slug !== slug),
      activeChannel: state.activeChannel?.slug === slug ? null : state.activeChannel,
    })),
}));
