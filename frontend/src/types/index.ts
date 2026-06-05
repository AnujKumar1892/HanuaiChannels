export interface User {
  id: number;
  username: string;
  email: string;
  role: 'admin' | 'management' | 'employee';
  department: string | null;
  about: string | null;
  profile_pic_url: string | null;
  last_seen: string | null;
  initial?: string;
}

export interface Channel {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  profile_pic_url: string | null;
  member_count: number;
  unread_count: number;
  members: { id: number; username: string; role: string; initial: string }[];
  created_at: string;
}

export interface ChatMessage {
  id: number;
  sender: User;
  message: string;
  file_url: string | null;
  image_url: string | null;
  channel: number;
  channel_name: string;
  channel_slug: string;
  is_edited: boolean;
  is_delivered: boolean;
  is_seen: boolean;
  is_deleted_for_everyone: boolean;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: number;
  type: 'message' | 'broadcast' | 'mention' | 'system';
  title: string;
  body: string;
  channel: number | null;
  channel_slug: string | null;
  channel_name: string | null;
  sender: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  success?: boolean;
}

export interface AuthResponse {
  user: User;
  access_token: string;
  refresh_token: string;
}

export interface WsMessage {
  type: 'message' | 'typing' | 'seen' | 'presence' | 'notification' | 'error' | 'unread_count';
  message?: string;
  sender?: string;
  sender_id?: number;
  message_id?: number;
  is_typing?: boolean;
  user_id?: number;
  username?: string;
  action?: 'online' | 'offline';
  ntype?: string;
  title?: string;
  body?: string;
  channel?: string;
  channel_slug?: string;
  count?: number;
  file_url?: string;
  file_name?: string;
  is_image?: boolean;
  is_broadcast?: boolean;
}
