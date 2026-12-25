'use client';
import { Eye, Gift } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PostView } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { Composer } from './Composer';
import { PostCard } from './PostCard';
import { TabBar } from './TabBar';

type Tab = 'new' | 'top' | 'following';
type TabKey = Tab | 'info';

export function Feed({ me, posts, followingIds, stories, shortcuts, hasActiveEvent = false }: { me: PublicUser; posts: PostView[]; followingIds: string[]; stories?: ReactNode; shortcuts?: ReactNode; hasActiveEvent?: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('new');
  const storiesRef = useRef<HTMLDivElement>(null);
  const [showHeaderAvatar, setShowHeaderAvatar] = useState(!stories);

  // Tampilkan foto profil di header atas hanya setelah StoryBar tergulir ke atas (agar tidak dobel).
  useEffect(() => {
    const el = storiesRef.current;
    if (!stories || !el) {
      setShowHeaderAvatar(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => setShowHeaderAvatar(!entry.isIntersecting),
      { rootMargin: '-56px 0px 0px 0px', threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [stories]);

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
          <div className="w-8">
            <Link
              href="/profile"
              aria-label="Profil"
              aria-hidden={!showHeaderAvatar}
              tabIndex={showHeaderAvatar ? 0 : -1}
              className={`block transition-all duration-300 ease-out ${showHeaderAvatar ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'}`}
            >
              <Avatar user={me} size={32} />
            </Link>
          </div>
          <img src="/logo.png" alt="KelasKu" className="h-9 w-auto" />
          <Link href="/event" aria-label="Detail semua event" title="Event & Hadiah" className="relative grid h-8 w-8 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white active:scale-90">
            <Gift size={21} />
            {hasActiveEvent && <span aria-hidden className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-black" />}
          </Link>
        </div>
      </div>

      {stories && <div ref={storiesRef}>{stories}</div>}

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