'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useChannels } from '@/hooks/useQueries';

export default function HomePage() {
  const { data: channels, isLoading } = useChannels();
  const router = useRouter();

  useEffect(() => {
    if (channels && channels.length > 0) {
      router.push(`/channel/${channels[0].slug}`);
    }
  }, [channels, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#06111F]">
        <div className="animate-spin w-8 h-8 border-2 border-[#00E5FF] border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-screen bg-[#06111F] text-[#556677]">
      <p>No channels available</p>
    </div>
  );
}
