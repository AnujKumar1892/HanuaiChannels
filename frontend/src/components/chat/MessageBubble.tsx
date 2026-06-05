'use client';

import type { ChatMessage } from '@/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { format } from 'date-fns';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
}

export default function MessageBubble({ message, isOwn }: MessageBubbleProps) {
  const timeStr = message.created_at
    ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className={`flex gap-2 ${isOwn ? 'flex-row-reverse' : ''}`}>
      {!isOwn && (
        <Avatar className="w-8 h-8 flex-shrink-0 mt-1">
          <AvatarFallback className="bg-[#0F2A47] text-[#00E5FF] text-xs">
            {message.sender.username?.[0]?.toUpperCase()}
          </AvatarFallback>
        </Avatar>
      )}

      <div className={`max-w-[70%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
        {!isOwn && (
          <span className="text-xs text-[#556677] mb-1 px-1">{message.sender.username}</span>
        )}

        <div
          className={`px-4 py-2 rounded-2xl ${
            isOwn
              ? 'bg-gradient-to-r from-[#008C95] to-[#006D8F] text-white rounded-br-md'
              : 'bg-[#0A1E33] text-[#CCDDEE] rounded-bl-md border border-[#0F2A47]'
          }`}
        >
          {message.is_deleted_for_everyone ? (
            <p className="text-sm italic text-[#556677]">This message was deleted</p>
          ) : (
            <>
              <p className="text-sm whitespace-pre-wrap break-words">{message.message}</p>
              {message.image_url && (
                <img
                  src={message.image_url}
                  alt="Shared image"
                  className="mt-2 rounded-lg max-w-full h-auto"
                />
              )}
              {message.file_url && !message.image_url && (
                <a
                  href={message.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-[#00E5FF] hover:underline"
                >
                  📎 {message.file_url.split('/').pop()}
                </a>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 mt-1 px-1">
          <span className="text-[10px] text-[#556677]">{timeStr}</span>
          {message.is_edited && <span className="text-[10px] text-[#556677]">(edited)</span>}
          {isOwn && message.is_seen && (
            <span className="text-[10px] text-[#00E5FF]">✓✓</span>
          )}
        </div>
      </div>
    </div>
  );
}
