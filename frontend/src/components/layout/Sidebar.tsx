'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useChannels, useUsers } from '@/hooks/useQueries';
import { useChannelStore } from '@/stores/channelStore';
import { useNotificationStore } from '@/stores/notificationStore';
import { useNotifications } from '@/hooks/useQueries';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Hash,
  Users,
  Megaphone,
  Settings,
  LogOut,
  Bell,
  ChevronDown,
  Plus,
  Search,
  AtSign,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { logout as apiLogout } from '@/lib/auth-api';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function Sidebar() {
  const { data: channels = [], isLoading: channelsLoading } = useChannels();
  const { data: users = [], isLoading: usersLoading } = useUsers();
  const { data: notifications } = useNotifications();
  const { setActiveChannel, setChannels } = useChannelStore();
  const { setNotifications, setUnreadCount } = useNotificationStore();
  const { user } = useAuthStore();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'channels' | 'dm'>('channels');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setChannels(channels);
  }, [channels, setChannels]);

  useEffect(() => {
    if (notifications) {
      setNotifications(notifications.notifications);
      setUnreadCount(notifications.unread_count);
    }
  }, [notifications, setNotifications, setUnreadCount]);

  const handleChannelClick = (channel: (typeof channels)[0]) => {
    setActiveChannel(channel);
    router.push(`/channel/${channel.slug}`);
  };

  const handleUserClick = (u: (typeof users)[0]) => {
    const dmChannel = channels.find(
      (c) => c.members.length === 2 && c.members.some((m) => m.id === u.id)
    );
    if (dmChannel) {
      handleChannelClick(dmChannel);
    }
  };

  const handleLogout = async () => {
    await apiLogout();
    useAuthStore.setState({ user: null, isAuthenticated: false });
    router.push('/login');
  };

  const filteredChannels = channels.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredUsers = users
    .filter((u) => u.id !== user?.id)
    .filter((u) => u.username.toLowerCase().includes(searchQuery.toLowerCase()));

  const isLoading = activeTab === 'channels' ? channelsLoading : usersLoading;

  return (
    <div className="w-80 bg-[#0A1E33] border-r border-[#0F2A47] flex flex-col">
      <div className="p-4 pb-3 border-b border-[#0F2A47]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#00E5FF]">TeamConnect</h2>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 text-[#8899AA] hover:text-white transition-colors">
              <Avatar className="w-7 h-7">
                <AvatarImage src={user?.profile_pic_url || undefined} />
                <AvatarFallback className="bg-[#0F2A47] text-[#00E5FF] text-xs">
                  {user?.username?.[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <ChevronDown className="w-4 h-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-[#0F2A47] border-[#1A3A5C] text-white">
              <DropdownMenuItem className="text-[#8899AA] cursor-default">
                {user?.username} ({user?.role})
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[#1A3A5C]" />
              <DropdownMenuItem onClick={() => router.push('/admin/users')} className="hover:bg-[#1A3A5C]">
                <Settings className="w-4 h-4 mr-2" />
                Admin Panel
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="hover:bg-[#1A3A5C] text-red-400">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="px-4 pt-2">
        <div className="flex bg-[#06111F] rounded-lg p-1">
          <button
            onClick={() => { setActiveTab('channels'); setSearchQuery(''); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-md transition-all ${
              activeTab === 'channels'
                ? 'bg-[#0F2A47] text-[#00E5FF]'
                : 'text-[#556677] hover:text-[#CCDDEE]'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            Channels
          </button>
          <button
            onClick={() => { setActiveTab('dm'); setSearchQuery(''); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-md transition-all ${
              activeTab === 'dm'
                ? 'bg-[#0F2A47] text-[#00E5FF]'
                : 'text-[#556677] hover:text-[#CCDDEE]'
            }`}
          >
            <AtSign className="w-3.5 h-3.5" />
            Direct Messages
          </button>
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#556677]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'channels' ? 'Search channels...' : 'Search people...'}
            className="w-full bg-[#06111F] border border-[#0F2A47] rounded-lg pl-9 pr-3 py-2 text-sm text-[#CCDDEE] placeholder:text-[#556677] focus:outline-none focus:border-[#00E5FF]/50 focus:ring-1 focus:ring-[#00E5FF]/20 transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[#8899AA] text-xs font-semibold uppercase tracking-wider">
            {activeTab === 'channels' ? 'Channels' : 'People'}
          </span>
          {activeTab === 'channels' && user?.role === 'admin' && (
            <button className="hover:text-[#00E5FF] transition-colors">
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-1">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-[#0F2A47]/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {activeTab === 'channels' ? (
              filteredChannels.length === 0 ? (
                <p className="text-sm text-[#556677] py-4 text-center">
                  {searchQuery ? 'No channels found' : 'No channels yet'}
                </p>
              ) : (
                filteredChannels.map((channel) => (
                  <button
                    key={channel.slug}
                    onClick={() => handleChannelClick(channel)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left hover:bg-[#0F2A47] transition-colors group"
                  >
                    <Hash className="w-4 h-4 text-[#556677] flex-shrink-0" />
                    <span className="flex-1 truncate text-sm text-[#CCDDEE] group-hover:text-white">
                      {channel.name}
                    </span>
                    {channel.unread_count > 0 && (
                      <Badge className="bg-[#00E5FF] text-[#06111F] text-xs px-1.5 py-0 h-5 min-w-5 flex items-center justify-center">
                        {channel.unread_count}
                      </Badge>
                    )}
                  </button>
                ))
              )
            ) : (
              filteredUsers.length === 0 ? (
                <p className="text-sm text-[#556677] py-4 text-center">
                  {searchQuery ? 'No people found' : 'No one else here'}
                </p>
              ) : (
                filteredUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => handleUserClick(u)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left hover:bg-[#0F2A47] transition-colors group"
                  >
                    <Avatar className="w-7 h-7 flex-shrink-0">
                      <AvatarImage src={u.profile_pic_url || undefined} />
                      <AvatarFallback className="bg-[#0F2A47] text-[#00E5FF] text-xs">
                        {u.username?.[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#CCDDEE] group-hover:text-white truncate">{u.username}</p>
                      <p className="text-xs text-[#556677] capitalize">{u.role}</p>
                    </div>
                  </button>
                ))
              )
            )}
          </div>
        )}

        {(user?.role === 'admin' || user?.role === 'management') && (
          <>
            <div className="mt-4 mb-2">
              <span className="text-[#8899AA] text-xs font-semibold uppercase tracking-wider">
                Quick Actions
              </span>
            </div>
            <div className="space-y-1">
              <button
                onClick={() => router.push('/broadcast')}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left hover:bg-[#0F2A47] transition-colors group"
              >
                <Megaphone className="w-4 h-4 text-[#556677] flex-shrink-0" />
                <span className="text-sm text-[#CCDDEE] group-hover:text-white">Broadcast</span>
              </button>
            </div>
          </>
        )}
      </div>

      <div className="p-3 border-t border-[#0F2A47]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Avatar className="w-8 h-8">
              <AvatarImage src={user?.profile_pic_url || undefined} />
              <AvatarFallback className="bg-[#0F2A47] text-[#00E5FF] text-sm">
                {user?.username?.[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-white">{user?.username}</p>
              <p className="text-xs text-[#556677] capitalize">{user?.role}</p>
            </div>
          </div>
          <button className="relative p-2 text-[#556677] hover:text-[#00E5FF] transition-colors">
            <Bell className="w-5 h-5" />
            {notifications?.unread_count && notifications.unread_count > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-[#00E5FF] rounded-full" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
