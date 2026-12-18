'use client';
import { Heart, LayoutList, Play, Repeat2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { FilmView } from '@/lib/films';
import type { PostView, RepostEntry } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { CommentItem } from './CommentItem';
import { FavoriteFilms } from './FavoriteFilms';
import { PostCard } from './PostCard';
import { TabBar } from './TabBar';
import { mediaUrl } from '@/lib/media';

type Tab = 'posts' | 'reels' | 'reposts' | 'films';

export function ProfileTabs({
  user, posts, reposts, films, own,
}: { user: PublicUser; posts: PostView[]; reposts: RepostEntry[]; films: FilmView[]; own: boolean }) {
  const [tab, setTab] = useState<Tab>('posts');
  // Reels = video yang dia posting + video orang lain yang dia posting ulang, terbaru dulu.
  const reels = [
    ...posts.filter((p) => p.media?.type === 'video').map((p) => ({ post: p, reposted: false, at: p.createdAt })),
    ...reposts.flatMap((r) => (r.kind === 'post' && r.post.media?.type === 'video' ? [{ post: r.post, reposted: true, at: r.at }] : [])),
  ]
    .filter((e, i, all) => all.findIndex((x) => x.post.id === e.post.id) === i)
    .sort((a, b) => b.at - a.at);

  const tabs = [
    { key: 'posts' as const, label: 'Postingan', Icon: LayoutList },
    { key: 'reels' as const, label: 'Reels', Icon: Play },
    { key: 'reposts' as const, label: 'Posting ulang', Icon: Repeat2 },
    { key: 'films' as const, label: 'Film favorit', Icon: Heart },
  ];
  const who = own ? 'Kamu' : user.name;

  return (
    <>
      <TabBar<Tab> tabs={tabs} value={tab} onChange={setTab} iconOnly className="sticky top-14 z-20 bg-black/60 backdrop-blur-xl" />

      {tab === 'posts' && (
        posts.length
          ? posts.map((p) => <PostCard key={p.id} post={p} />)
          : <Empty text={own ? 'Kamu belum posting apa-apa. Tap Posting di bawah untuk mulai.' : `${user.name} belum posting apa-apa.`} />
      )}

      {tab === 'reels' && (
        reels.length
          ? (
            <div className="grid grid-cols-3 gap-0.5 p-0.5">
              {reels.map(({ post, reposted }) => (
                <Link key={post.id} href={`/reels?v=${post.id}`} aria-label={`Buka reel ${post.author.name}`} className="relative block aspect-[9/16] overflow-hidden bg-white/5">
                  <video src={`${mediaUrl(post.media!.file)}#t=0.1`} muted playsInline preload="metadata" className="pointer-events-none h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
                  {reposted && <Repeat2 size={16} strokeWidth={2.6} className="absolute right-1.5 top-1.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]" aria-label="Posting ulang" />}
                  <span className="absolute bottom-1.5 left-2 flex items-center gap-1 text-[12px] font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                    <Heart size={13} fill="white" strokeWidth={0} /> {post.likeCount}
                  </span>
                </Link>
              ))}
            </div>
          )
          : (
            <Empty
              text={own ? 'Belum ada Reels kamu.' : `${user.name} belum punya Reels.`}
              hint={own ? 'Video yang kamu posting atau posting ulang dari Reels muncul di sini.' : undefined}
            />
          )
      )}

      {tab === 'reposts' && (
        reposts.length
          ? reposts.map((r) => (
              <div key={r.id}>
                <p className="flex items-center gap-2 px-4 pt-3 text-[13px] font-semibold text-white/50">
                  <Repeat2 size={15} /> {who} memposting ulang
                </p>
                {r.kind === 'post'
                  ? <PostCard post={r.post} />
                  : <CommentItem c={r.comment} standalone />}
              </div>
            ))
          : (
            <Empty
              icon
              text={own ? 'Belum ada yang kamu posting ulang.' : `${user.name} belum memposting ulang apa-apa.`}
              hint={own ? 'Tap ikon panah berputar di postingan atau balasan untuk menaruhnya di sini.' : undefined}
            />
          )
      )}

      {tab === 'films' && <FavoriteFilms films={films} name={user.name} own={own} />}
    </>
  );
}

function Empty({ text, hint, icon = false }: { text: string; hint?: string; icon?: boolean }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center text-white/50">
      {icon && <Repeat2 size={30} className="mb-3" />}
      <p className="font-semibold text-white/70">{text}</p>
      {hint && <p className="mt-1 text-sm">{hint}</p>}
    </div>
  );
}
