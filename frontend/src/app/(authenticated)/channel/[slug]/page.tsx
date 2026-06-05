'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import AppShell from '@/components/layout/AppShell';
import MessageList from '@/components/chat/MessageList';
import { useChannelStore } from '@/stores/channelStore';
import { useChannels } from '@/hooks/useQueries';

export default function ChannelPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { data: channels } = useChannels();
  const { activeChannel, setActiveChannel } = useChannelStore();

  useEffect(() => {
    if (channels && slug) {
      const channel = channels.find((ch) => ch.slug === slug);
      if (channel && activeChannel?.slug !== slug) {
        setActiveChannel(channel);
      }
    }
  }, [channels, slug, activeChannel?.slug, setActiveChannel]);

  return (
    <AppShell>
      <MessageList slug={slug} />
    </AppShell>
  );
}
