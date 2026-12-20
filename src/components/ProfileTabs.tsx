'use client';
import { Clapperboard, Heart, LayoutList, Repeat2 } from 'lucide-react';
import { useState } from 'react';
import type { FilmView } from '@/lib/films';
import type { PostView, RepostEntry } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { ActedFilms } from './ActedFilms';
import { CommentItem } from './CommentItem';
import { FavoriteFilms } from './FavoriteFilms';
import { PostCard } from './PostCard';
import { TabBar } from './TabBar';

type Tab = 'posts' | 'acted' | 'reposts' | 'films';

export function ProfileTabs({
  user, posts, reposts, films, acted, own,
}: { user: PublicUser; posts: PostView[]; reposts: RepostEntry[]; films: FilmView[]; acted: FilmView[]; own: boolean }) {
  const [tab, setTab] = useState<Tab>('posts');
  const tabs = [
    { key: 'posts' as const, label: 'Postingan', Icon: LayoutList },
    { key: 'acted' as const, label: 'Film dimainkan', Icon: Clapperboard },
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

      {tab === 'acted' && <ActedFilms films={acted} name={user.name} own={own} />}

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
