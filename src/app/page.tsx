import { CalendarCheck, Camera, Clapperboard, Images, Shield } from 'lucide-react';
import Link from 'next/link';
import { Feed } from '@/components/Feed';
import { StoryBar } from '@/components/StoryBar';
import { requireMe } from '@/lib/auth';
import { listPosts } from '@/lib/queries';
import { followingIds } from '@/lib/social';
import { listRings } from '@/lib/stories';

export default async function Home() {
  const me = await requireMe();
  const [posts, following, rings] = await Promise.all([listPosts(me), me.role === 'guest' ? [] : followingIds(me.id), listRings(me.id)]);
  const shortcuts = [
    ...(me.role !== 'guest' ? [{ href: '/tugas', label: 'Roster & Tugas', Icon: CalendarCheck }] : []),
    { href: '/galeri', label: 'Galeri Kelas', Icon: Images },
    { href: '/random-picture', label: 'RANDOM PICTURE', Icon: Camera },
    { href: '/film', label: 'Film RPL 1', Icon: Clapperboard },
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