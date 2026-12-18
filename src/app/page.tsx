import { CalendarCheck, ChevronRight, Images } from 'lucide-react';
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
  return (
    <>
      <StoryBar me={me} rings={rings} />
      {me.role !== 'guest' && (
        <Link href="/tugas" className="flex items-center gap-3 border-b border-white/10 px-4 py-3 font-bold hover:bg-white/5">
          <CalendarCheck size={20} /> <span className="flex-1">Roster, Piket &amp; Tugas</span> <ChevronRight size={18} className="text-white/40" />
        </Link>
      )}
      <Link href="/galeri" className="flex items-center gap-3 border-b border-white/10 px-4 py-3 font-bold hover:bg-white/5">
        <Images size={20} /> <span className="flex-1">Galeri Kelas</span> <ChevronRight size={18} className="text-white/40" />
      </Link>
      <Feed me={me} posts={posts} followingIds={following} />
    </>
  );
}
