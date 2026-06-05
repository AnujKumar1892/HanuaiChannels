'use client';

import { useEffect, useRef } from 'react';
import { useChannelMessages } from '@/hooks/useQueries';
import { useMessageStore } from '@/stores/messageStore';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';
import { useAuthStore } from '@/stores/authStore';

export default function MessageList({ slug }: { slug: string }) {
  const { data, isLoading } = useChannelMessages(slug);
  const { messagesByChannel, setMessages } = useMessageStore();
  const { user } = useAuthStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (data) {
      setMessages(slug, data);
    }
  }, [data, slug, setMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesByChannel[slug]?.length]);

  const messages = messagesByChannel[slug] || [];

  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-[#06111F]">
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#00E5FF] border-t-transparent rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#06111F]">
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-[#556677]">
            <p>No messages yet. Start the conversation!</p>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              isOwn={message.sender.id === user?.id}
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <TypingIndicator slug={slug} />
      <MessageInput slug={slug} />
    </div>
  );
}
