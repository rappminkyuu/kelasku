import { CalendarCheck, Camera, Clapperboard, Hourglass, Images, Inbox, GraduationCap, History, Shield, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { Feed } from '@/components/Feed';
import { StoryBar } from '@/components/StoryBar';
import { requireMe } from '@/lib/auth';
import { gradDaysLeft } from '@/lib/kelulusan';
import { countMemories } from '@/lib/memories';
import { listPosts } from '@/lib/queries';
import { followingIds } from '@/lib/social';
import { listRings } from '@/lib/stories';

export default async function Home() {
  const me = await requireMe();
  const [posts, following, rings, memories, gradLeft] = await Promise.all([listPosts(me), me.role === 'guest' ? [] : followingIds(me.id), listRings(me.id), countMemories().catch(() => 0), gradDaysLeft().catch(() => null)]);
  const shortcuts = [
    ...(me.role !== 'guest' ? [{ href: '/tugas', label: 'Roster & Tugas', Icon: CalendarCheck }] : []),
    { href: '/kelulusan', label: gradLeft === null ? 'Hitung Mundur Lulus' : gradLeft === 0 ? 'Hari Kelulusan!' : `Lulus ${gradLeft} hari lagi`, Icon: GraduationCap },
    { href: '/kenangan', label: memories > 0 ? `Kenangan Hari Ini (${memories})` : 'Kenangan Hari Ini', Icon: History },
    { href: '/wrapped', label: 'Kelasku Wrapped', Icon: Sparkles },
    { href: '/galeri', label: 'Galeri Kelas', Icon: Images },
    { href: '/random-picture', label: 'RANDOM PICTURE', Icon: Camera },
    { href: '/film', label: 'Film RPL 1', Icon: Clapperboard },
    ...(me.role !== 'guest' ? [{ href: '/saran', label: 'Kotak Saran', Icon: Inbox }, { href: '/kapsul', label: 'Kapsul Waktu', Icon: Hourglass }] : []),
    ...(me.role === 'admin' ? [{ href: '/admin', label: 'Panel Admin', Icon: Shield }] : []),
  ];
  return (
    <>
      <StoryBar me={me} rings={rings} />
      <nav aria-label="Pintasan" className="grid grid-cols-2 gap-2 border-b border-white/10 p-3">
        {shortcuts.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-[14px] font-bold transition hover:bg-white/10 active:scale-[0.97]">
            <Icon size={19} className="shrink-0 text-white/70" /> <span className="min-w-0 truncate">{label}</span>
          </Link>
        ))}
      </nav>
      <Feed me={me} posts={posts} followingIds={following} />
    </>
  );
}