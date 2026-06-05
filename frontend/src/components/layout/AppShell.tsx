'use client';

import { useState } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import RightPanel from './RightPanel';
import { useChannelStore } from '@/stores/channelStore';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [showRightPanel, setShowRightPanel] = useState(true);
  const activeChannel = useChannelStore((state) => state.activeChannel);

  return (
    <div className="flex h-screen bg-[#06111F] overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        {activeChannel && (
          <TopBar
            channel={activeChannel}
            showRightPanel={showRightPanel}
            onToggleRightPanel={() => setShowRightPanel(!showRightPanel)}
          />
        )}
        <main className="flex-1 overflow-hidden">{children}</main>
      </div>

      {showRightPanel && activeChannel && <RightPanel channel={activeChannel} />}
    </div>
  );
}
