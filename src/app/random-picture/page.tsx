import { Camera } from 'lucide-react';
import { Header } from '@/components/Header';
import { PostCard } from '@/components/PostCard';
import { RandomAlbumCard } from '@/components/RandomAlbumCard';
import { RandomPictureComposer } from '@/components/RandomPictureComposer';
import { requireMe } from '@/lib/auth';
import { listRandomPictures, type PostView } from '@/lib/queries';

export const dynamic = 'force-dynamic';

type Entry = { kind: 'album'; key: string; posts: PostView[] } | { kind: 'post'; key: string; post: PostView };

export default async function RandomPicturePage() {
  const me = await requireMe('/random-picture');
  const posts = await listRandomPictures(me);
  const entries: Entry[] = [];
  const albums = new Map<string, PostView[]>();
  for (const p of posts) {
    if (p.album) {
      const group = albums.get(p.album);
      if (group) group.push(p);
      else {
        const next = [p];
        albums.set(p.album, next);
        entries.push({ kind: 'album', key: p.album, posts: next });
      }
    } else {
      entries.push({ kind: 'post', key: p.id, post: p });
    }
  }
  return <><Header title="RANDOM PICTURE" back />
    {me.role !== 'guest' && <RandomPictureComposer me={me}/>}
    {entries.length ? entries.map(e =>
      e.kind === 'album' && e.posts.length > 1
        ? <RandomAlbumCard key={e.key} posts={e.posts} />
        : <PostCard key={e.key} post={e.kind === 'album' ? e.posts[0] : e.post} />
    ) : <div className="flex flex-col items-center px-8 py-20 text-center text-white/45"><Camera size={34} className="mb-3"/><p className="font-semibold text-white/70">Belum ada foto.</p><p className="mt-1 text-sm">Jadilah yang pertama membagikan RANDOM PICTURE.</p></div>}
  </>;
}
