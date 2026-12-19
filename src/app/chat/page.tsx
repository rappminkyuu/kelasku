import { SquarePen } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChatTabs } from '@/components/ChatTabs';
import { ChatList } from '@/components/ChatList';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { listChats } from '@/lib/social';
import { syncHangouts } from '@/lib/tongkrongan';

export const dynamic = 'force-dynamic';

export default async function ChatPage() {
  const me = await requireMe('/chat');
  if (me.role === 'guest') redirect('/');
  await syncHangouts().catch(() => {});
  const chats = await listChats(me.id);
  return (
    <>
      <Header
        title="Pesan"
        right={
          <Link href="/chat/new" aria-label="Pesan baru" title="Pesan baru" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
            <SquarePen size={20} />
          </Link>
        }
      />
      <ChatTabs active="chat" />
      <ChatList initial={chats} />
    </>
  );
}
