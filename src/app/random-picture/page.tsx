import { BookOpen, Camera, ChevronLeft, Ghost, Laugh } from 'lucide-react';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { PostCard } from '@/components/PostCard';
import { RandomPictureComposer } from '@/components/RandomPictureComposer';
import { RandomShuffle } from '@/components/RandomShuffle';
import { albumKey, albumTitle } from '@/lib/albums';
import { requireMe } from '@/lib/auth';
import { mediaUrl } from '@/lib/media';
import { listRandomPictures, type PostView } from '@/lib/queries';

export const dynamic = 'force-dynamic';

const empty = (
  <div className="flex flex-col items-center px-8 py-20 text-center text-white/45"><Camera size={34} className="mb-3" /><p className="font-semibold text-white/70">Belum ada foto.</p><p className="mt-1 text-sm">Jadilah yang pertama membagikan RANDOM PICTURE.</p></div>
);

function groupAlbums(posts: PostView[]) {
  const map = new Map<string, PostView[]>();
  for (const p of posts) {
    const k = albumKey(p);
    (map.get(k) ?? map.set(k, []).get(k)!).push(p);
  }
  return [...map.entries()].map(([key, list]) => ({ key, list, first: Math.min(...list.map((p) => p.createdAt)), last: Math.max(...list.map((p) => p.createdAt)) }))
    .sort((a, b) => b.last - a.last);
}

export default async function RandomPicturePage({ searchParams }: { searchParams: { tab?: string; album?: string } }) {
  const me = await requireMe('/random-picture');
  const inAlbum = typeof searchParams.album === 'string' && /^[\w-]+$/.test(searchParams.album) ? searchParams.album : null;
  const tab = searchParams.tab === 'album' || inAlbum ? 'album' : searchParams.tab === 'funny' ? 'funny' : searchParams.tab === 'aib' ? 'aib' : 'semua';
  const posts = await listRandomPictures(me, tab === 'semua' ? 100 : 300);

  const tabLink = (href: string, label: string, active: boolean) => (
    <Link href={href} className={`flex-1 border-b-2 py-3 text-center text-sm font-bold ${active ? 'border-white text-white' : 'border-transparent text-white/50 hover:text-white'}`}>{label}</Link>
  );

  let body;
  if (inAlbum) {
    const list = posts.filter((p) => albumKey(p) === inAlbum);
    const first = list.length ? Math.min(...list.map((p) => p.createdAt)) : Date.now();
    body = <>
      <Link href="/random-picture?tab=album" className="flex items-center gap-1 border-b border-white/10 px-3 py-3 text-sm font-bold text-white/70 hover:text-white"><ChevronLeft size={18} /> Semua album · {albumTitle(inAlbum, first)} ({list.length} foto)</Link>
      {list.length ? list.map((p) => <PostCard key={p.id} post={p} />) : empty}
    </>;
  } else if (tab === 'album') {
    const albums = groupAlbums(posts);
    body = albums.length ? (
      <div className="grid grid-cols-2 gap-3 p-3">
        {albums.map((a) => (
          <Link key={a.key} href={`/random-picture?album=${a.key}`} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] transition active:scale-[0.97]">
            <div className="grid aspect-square grid-cols-2 gap-px bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.list.slice(0, 4).map((p) => <img key={p.id} src={mediaUrl(p.media!.file)} alt="" loading="lazy" className="h-full w-full object-cover" />)}
            </div>
            <div className="px-3 py-2"><p className="truncate text-sm font-bold">{albumTitle(a.key, a.first)}</p><p className="text-xs text-white/50">{a.list.length} foto</p></div>
          </Link>
        ))}
      </div>
    ) : empty;
  } else if (tab === 'funny') {
    const funny = posts.filter((p) => p.funny);
    body = funny.length ? funny.map((p) => <PostCard key={p.id} post={p} />) : (
      <div className="flex flex-col items-center px-8 py-20 text-center text-white/45"><Laugh size={34} className="mb-3" /><p className="font-semibold text-white/70">Belum ada POTO FUNNY.</p><p className="mt-1 text-sm">Centang "Tandai sebagai POTO FUNNY" saat membagikan foto, atau tandai foto lama lewat menu ⋯.</p></div>
    );
  } else if (tab === 'aib') {
    const aib = posts.filter((p) => p.aib);
    body = aib.length ? aib.map((p) => <PostCard key={p.id} post={p} />) : (
      <div className="flex flex-col items-center px-8 py-20 text-center text-white/45"><Ghost size={34} className="mb-3" /><p className="font-semibold text-white/70">Belum ada POTO AIB.</p><p className="mt-1 text-sm">Centang "Tandai sebagai POTO AIB" saat membagikan foto, atau tandai foto lama lewat menu ⋯.</p></div>
    );
  } else {
    body = posts.length ? posts.map((p) => <PostCard key={p.id} post={p} />) : empty;
  }

  return <><Header title="RANDOM PICTURE" back />
    {me.role !== 'guest' && <RandomPictureComposer me={me} />}
    <div className="border-b border-white/10 px-4 py-3"><RandomShuffle /></div>
    <div className="flex border-b border-white/10">
      {tabLink('/random-picture', 'Semua', tab === 'semua')}
      {tabLink('/random-picture?tab=funny', 'POTO FUNNY', tab === 'funny')}
      {tabLink('/random-picture?tab=aib', 'POTO AIB', tab === 'aib')}
      <Link href="/random-picture?tab=album" aria-label="Album" title="Album" className={`grid w-12 shrink-0 place-items-center border-b-2 ${tab === 'album' ? 'border-white text-white' : 'border-transparent text-white/50 hover:text-white'}`}><BookOpen size={20} /></Link>
    </div>
    {body}
  </>;
}
