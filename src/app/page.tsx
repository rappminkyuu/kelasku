import { CalendarCheck, Camera, Clapperboard, GraduationCap, HeartHandshake, History, Hourglass, Images, Inbox, Shield, Sparkles, Palette, Waypoints, Radio, Store, Moon } from 'lucide-react';
import Link from 'next/link';
import { EventFloatingButton } from '@/components/EventFloatingButton';
import { Feed } from '@/components/Feed';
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
    ...(me.role !== 'guest' ? [{ href: '/tugas', label: 'Roster', Icon: CalendarCheck, badge: 0 }] : []),
    ...(me.role !== 'guest' ? [{ href: '/toko', label: 'Toko', Icon: Store, badge: 0 }] : []),
    ...(me.role !== 'guest' ? [{ href: '/werewolf', label: 'Werewolf', Icon: Moon, badge: 0 }] : []),
    { href: '/live', label: 'Live', Icon: Radio, badge: 0 },
    { href: '/kenangan', label: 'Kenangan', Icon: History, badge: memories },
    { href: '/pertemanan', label: 'Jaringan', Icon: Waypoints, badge: 0 },
    { href: '/wrapped', label: 'Wrapped', Icon: Sparkles, badge: 0 },
    { href: '/apresiasi', label: 'Apresiasi', Icon: HeartHandshake, badge: 0 },
    { href: '/galeri', label: 'Galeri', Icon: Images, badge: 0 },
    { href: '/random-picture', label: 'Random', Icon: Camera, badge: 0 },
    { href: '/film', label: 'Film', Icon: Clapperboard, badge: 0 },
    { href: '/canvas', label: 'Canvas', Icon: Palette, badge: 0 },
    ...(me.role !== 'guest'
      ? [
          { href: '/saran', label: 'Saran', Icon: Inbox, badge: 0 },
          { href: '/kapsul', label: 'Kapsul', Icon: Hourglass, badge: 0 },
        ]
      : []),
    ...(me.role === 'admin' ? [{ href: '/admin', label: 'Admin', Icon: Shield, badge: 0 }] : []),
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
      stories={<StoryBar me={me} rings={rings} />}
      shortcuts={
        <div className="border-b border-white/10 p-3">
          <Link href="/kelulusan" className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm font-bold transition hover:bg-white/10 active:scale-[0.98]">
            <GraduationCap size={22} className="shrink-0 text-white/80" />
            <span className="min-w-0 flex-1 truncate">{gradText}</span>
            <span className="text-white/40">›</span>
          </Link>
          <nav aria-label="Pintasan" className="mt-3 grid grid-cols-4 gap-2">
            {shortcuts.map(({ href, label, Icon, badge }) => (
              <Link key={href} href={href} className="relative flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] px-1 py-3 text-[12px] font-bold transition hover:bg-white/10 active:scale-95">
                <Icon size={22} className="text-white/70" />
                <span className="max-w-full truncate">{label}</span>
                {badge > 0 && <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-white px-1 text-center text-[10px] font-extrabold text-black">{badge}</span>}
              </Link>
            ))}
          </nav>
        </div>
      }
    />
    </>
  );
}
