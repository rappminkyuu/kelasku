import { Plus } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChannelList } from '@/components/ChannelList';
import { ChatTabs } from '@/components/ChatTabs';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { listChannels } from '@/lib/channels';

export const dynamic = 'force-dynamic';

export default async function ChannelsPage() {
  const me = await requireMe('/saluran');
  if (me.role === 'guest') redirect('/');
  const channels = await listChannels(me.id);
  return (
    <>
      <Header
        title="Pesan"
        right={
          <Link href="/saluran/new" aria-label="Buat saluran" title="Buat saluran" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
            <Plus size={22} />
          </Link>
        }
      />
      <ChatTabs active="saluran" />
      <ChannelList channels={channels} />
    </>
  );
}
