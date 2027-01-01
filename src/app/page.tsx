import { GraduationCap } from 'lucide-react';
import Link from 'next/link';
import { EventFloatingButton } from '@/components/EventFloatingButton';
import { Feed } from '@/components/Feed';
import { InstantStack } from '@/components/instant/InstantStack';
import { ShortcutMenu } from '@/components/ShortcutMenu';
import { StoryBar } from '@/components/StoryBar';
import { requireMe } from '@/lib/auth';
import { activeEvents } from '@/lib/events';
import { gradDaysLeft } from '@/lib/kelulusan';
import { countMemories } from '@/lib/memories';
import { listPosts } from '@/lib/queries';
import { followingIds } from '@/lib/social';
import { listRings } from '@/lib/stories';

export default async function Home() {
  const me = await requireMe();
  const [posts, following, rings, memories, gradLeft] = await Promise.all([listPosts(me), me.role === 'guest' ? [] : followingIds(me.id), listRings(me.id), countMemories().catch(() => 0), gradDaysLeft().catch(() => null)]);
  const shortcuts = [
    ...(me.role !== 'guest' ? [{ href: '/tugas', label: 'Roster', badge: 0 }] : []),
    ...(me.role !== 'guest' ? [{ href: '/toko', label: 'Toko', badge: 0 }] : []),
    ...(me.role !== 'guest' ? [{ href: '/werewolf', label: 'Werewolf', badge: 0 }] : []),
    { href: '/live', label: 'Live', badge: 0 },
    { href: '/kenangan', label: 'Kenangan', badge: memories },
    { href: '/pertemanan', label: 'Jaringan', badge: 0 },
    { href: '/wrapped', label: 'Wrapped', badge: 0 },
    { href: '/apresiasi', label: 'Apresiasi', badge: 0 },
    { href: '/galeri', label: 'Galeri', badge: 0 },
    { href: '/random-picture', label: 'Random', badge: 0 },
    { href: '/film', label: 'Film', badge: 0 },
    { href: '/canvas', label: 'Canvas', badge: 0 },
    ...(me.role !== 'guest'
      ? [
          { href: '/saran', label: 'Saran', badge: 0 },
          { href: '/kapsul', label: 'Kapsul', badge: 0 },
        ]
      : []),
    ...(me.role === 'admin' ? [{ href: '/admin', label: 'Admin', badge: 0 }] : []),
  ];
  const currentEvents = activeEvents();
  const activeEvent = currentEvents[0];
  const gradText = gradLeft === null ? 'Hitung mundur kelulusan' : gradLeft === 0 ? 'Hari ini kelulusan!' : `${gradLeft} hari lagi menuju kelulusan`;
  return (
    <>
    {activeEvent && (
      <EventFloatingButton
        href={`/event/${activeEvent.id}`}
        label={activeEvent.title}
        img={activeEvent.buttonImg}
      />
    )}
    <Feed
      me={me}
      posts={posts}
      followingIds={following}
      hasActiveEvent={currentEvents.length > 0}
      stories={<><StoryBar me={me} rings={rings} />{me.role !== 'guest' && <InstantStack />}</>}
      shortcuts={
        <div className="border-b border-white/10 p-3">
          <Link href="/kelulusan" className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm font-bold transition hover:bg-white/10 active:scale-[0.98]">
            <GraduationCap size={22} className="shrink-0 text-white/80" />
            <span className="min-w-0 flex-1 truncate">{gradText}</span>
            <span className="text-white/40">›</span>
          </Link>
          <ShortcutMenu items={shortcuts} />
        </div>
      }
    />
    </>
  );
}
