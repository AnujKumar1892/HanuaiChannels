'use client';

import type { Channel } from '@/types';
import { Hash, PanelRightClose, PanelRightOpen } from 'lucide-react';

interface TopBarProps {
  channel: Channel;
  showRightPanel: boolean;
  onToggleRightPanel: () => void;
}

export default function TopBar({ channel, showRightPanel, onToggleRightPanel }: TopBarProps) {
  return (
    <div className="h-14 bg-[#0A1E33] border-b border-[#0F2A47] flex items-center px-4 gap-3">
      <Hash className="w-5 h-5 text-[#00E5FF]" />
      <div className="flex-1 min-w-0">
        <h2 className="text-white font-semibold truncate">{channel.name}</h2>
        {channel.description && (
          <p className="text-xs text-[#556677] truncate">{channel.description}</p>
        )}
      </div>
      <div className="flex items-center gap-1">
        <span className="text-xs text-[#556677] mr-2">{channel.member_count} members</span>
        <button
          onClick={onToggleRightPanel}
          className="p-2 text-[#556677] hover:text-[#00E5FF] transition-colors rounded-lg hover:bg-[#0F2A47]"
        >
          {showRightPanel ? <PanelRightClose className="w-5 h-5" /> : <PanelRightOpen className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}
