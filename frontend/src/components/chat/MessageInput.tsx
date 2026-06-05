'use client';

import { useState, useRef, useEffect } from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useAuthStore } from '@/stores/authStore';
import { PaperclipIcon, Send, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MessageInputProps {
  slug: string;
}

export default function MessageInput({ slug }: MessageInputProps) {
  const [message, setMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const { sendMessage, sendTyping } = useWebSocket(slug);
  const { user } = useAuthStore();
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleTyping = (value: string) => {
    setMessage(value);

    if (!isTyping) {
      setIsTyping(true);
      sendTyping(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      sendTyping(false);
    }, 2000);
  };

  const handleSend = () => {
    if (!message.trim()) return;

    sendMessage({
      type: 'message',
      message: message.trim(),
      sender: user?.username,
      sender_id: user?.id,
    });

    setMessage('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="p-3 bg-[#0A1E33] border-t border-[#0F2A47]">
      <div className="flex items-center gap-2">
        <button className="p-2 text-[#556677] hover:text-[#00E5FF] transition-colors rounded-lg hover:bg-[#0F2A47]">
          <PaperclipIcon className="w-5 h-5" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={message}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          className="flex-1 bg-[#0F2A47] border border-[#1A3A5C] rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-[#556677] focus:outline-none focus:border-[#00E5FF] focus:ring-1 focus:ring-[#00E5FF]/20"
        />

        <DropdownMenu>
          <DropdownMenuTrigger className="p-2 text-[#556677] hover:text-[#00E5FF] transition-colors rounded-lg hover:bg-[#0F2A47]">
            <ChevronDown className="w-5 h-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-[#0F2A47] border-[#1A3A5C] text-white">
            <DropdownMenuItem className="hover:bg-[#1A3A5C]">
              <Send className="w-4 h-4 mr-2" />
              Send to Channel
            </DropdownMenuItem>
            <DropdownMenuItem className="hover:bg-[#1A3A5C]">
              <span className="mr-2">📢</span>
              Broadcast
            </DropdownMenuItem>
            <DropdownMenuItem className="hover:bg-[#1A3A5C]">
              <span className="mr-2">👥</span>
              Multi-user
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          onClick={handleSend}
          disabled={!message.trim()}
          className="p-2 bg-gradient-to-r from-[#008C95] to-[#006D8F] text-white rounded-lg hover:from-[#00E5FF] hover:to-[#008C95] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
