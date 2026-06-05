'use client';

import type { Channel } from '@/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useWsStore } from '@/stores/wsStore';

interface RightPanelProps {
  channel: Channel;
}

export default function RightPanel({ channel }: RightPanelProps) {
  const onlineUsers = useWsStore((state) => state.onlineUsers);

  return (
    <div className="w-72 bg-[#0A1E33] border-l border-[#0F2A47] flex flex-col">
      <div className="p-4 border-b border-[#0F2A47]">
        <h3 className="text-sm font-semibold text-white">Members</h3>
        <p className="text-xs text-[#556677] mt-1">
          {channel.member_count} member{channel.member_count !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {channel.members.map((member) => {
          const isOnline = onlineUsers.has(member.id);
          return (
            <div
              key={member.id}
              className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-[#0F2A47] transition-colors"
            >
              <div className="relative">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={undefined} />
                  <AvatarFallback className="bg-[#0F2A47] text-[#00E5FF] text-xs">
                    {member.initial}
                  </AvatarFallback>
                </Avatar>
                {isOnline && (
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 border-2 border-[#0A1E33] rounded-full" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white truncate">{member.username}</p>
                <p className="text-xs text-[#556677] capitalize">{member.role}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
