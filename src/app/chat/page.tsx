import { SquarePen } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ActivityFeed } from '@/components/ActivityFeed';
import { ChatTabs } from '@/components/ChatTabs';
import { ChatList } from '@/components/ChatList';
import { Header } from '@/components/Header';
import { listActivities } from '@/lib/activity';
import { requireMe } from '@/lib/auth';
import { listChats } from '@/lib/social';
import { syncHangouts } from '@/lib/tongkrongan';

export const dynamic = 'force-dynamic';

export default async function ChatPage() {
  const me = await requireMe('/chat');
  if (me.role === 'guest') redirect('/');
  await syncHangouts().catch(() => {});
  const [chats, activity] = await Promise.all([listChats(me.id), listActivities(me.id, 5)]);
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
      <ActivityFeed initial={activity.items} unread={activity.unread} compact />
      <h2 className="px-4 pb-1 pt-3 text-[13px] font-extrabold uppercase tracking-wider text-white/60">Pesan</h2>
      <ChatList initial={chats} />
    </>
  );
}
