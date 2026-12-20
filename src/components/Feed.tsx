'use client';
import { Eye } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import type { PostView } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { Composer } from './Composer';
import { PostCard } from './PostCard';
import { TabBar } from './TabBar';

type Tab = 'new' | 'top' | 'following';
type TabKey = Tab | 'info';

export function Feed({ me, posts, followingIds, stories, shortcuts }: { me: PublicUser; posts: PostView[]; followingIds: string[]; stories?: ReactNode; shortcuts?: ReactNode }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('new');

  const list = useMemo(() => {
    if (tab === 'top') {
      const score = (p: PostView) => p.likeCount + p.commentCount * 2;
      return [...posts].sort((a, b) => score(b) - score(a) || b.createdAt - a.createdAt);
    }
    if (tab === 'following') {
      const ids = new Set(followingIds);
      return posts.filter((p) => ids.has(p.author.id));
    }
    return posts;
  }, [tab, posts, followingIds]);

  const empty = {
    new: 'Belum ada postingan.',
    top: 'Belum ada postingan yang ramai.',
    following: followingIds.length ? 'Orang yang kamu ikuti belum posting apa-apa.' : 'Kamu belum mengikuti siapa pun. Cari teman di tab Teman lalu tap Ikuti.',
  }[tab];

  return (
    <>
      <div className="sticky top-0 z-30 bg-black/60 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/profile" aria-label="Profil">
            <Avatar user={me} size={32} />
          </Link>
          <img src="/logo.png" alt="KelasKu" className="h-9 w-auto" />
          <span className="w-8" />
        </div>
      </div>

      {stories}

      <div className="sticky top-14 z-20 bg-black/60 backdrop-blur-xl">
        <TabBar<TabKey>
          tabs={[
            { key: 'new', label: 'Terbaru' },
            { key: 'top', label: 'Ramai' },
            ...(me.role !== 'guest' ? [{ key: 'following' as const, label: 'Mengikuti' }] : []),
            { key: 'info', label: 'Pengumuman' },
          ]}
          value={tab}
          onChange={(k) => (k === 'info' ? router.push('/pengumuman') : setTab(k))}
        />
      </div>

      {shortcuts}

      {me.role === 'guest' ? (
        <div className="flex items-start gap-3 border-b border-white/10 px-4 py-3 text-sm text-white/70">
          <Eye size={18} className="mt-0.5 shrink-0" />
          <p>Kamu masuk sebagai tamu. Kamu bisa suka dan membalas, tapi balasanmu tampil sebagai Someone.</p>
        </div>
      ) : (
        tab === 'new' && <Composer me={me} inline />
      )}

      {list.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-20 text-center text-white/50">
          <p>{empty}</p>
          {me.role !== 'guest' && tab === 'new' && <p className="mt-1">Tulis yang pertama di atas.</p>}
        </div>
      ) : (
        list.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </>
  );
}