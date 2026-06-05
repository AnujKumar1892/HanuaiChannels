'use client';

import { useWsStore } from '@/stores/wsStore';
import { useAuthStore } from '@/stores/authStore';

export default function TypingIndicator({ slug }: { slug: string }) {
  const typingUsers = useWsStore((state) => state.typingUsers.get(slug) || []);
  const { user } = useAuthStore();

  if (typingUsers.length === 0) return null;

  const displayNames = typingUsers.filter((name) => name !== user?.username);
  if (displayNames.length === 0) return null;

  const text =
    displayNames.length === 1
      ? `${displayNames[0]} is typing...`
      : `${displayNames[0]}, ${displayNames[1]}${displayNames.length > 2 ? ', and others' : ''} are typing...`;

  return (
    <div className="px-4 py-1 text-xs text-[#556677] italic">{text}</div>
  );
}
