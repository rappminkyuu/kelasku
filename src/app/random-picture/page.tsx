import { Camera } from 'lucide-react';
import { Header } from '@/components/Header';
import { PostCard } from '@/components/PostCard';
import { RandomPictureComposer } from '@/components/RandomPictureComposer';
import { requireMe } from '@/lib/auth';
import { listRandomPictures } from '@/lib/queries';

export const dynamic = 'force-dynamic';
export default async function RandomPicturePage() {
  const me = await requireMe('/random-picture');
  const posts = await listRandomPictures(me);
  return <><Header title="RANDOM PICTURE" back />
    {me.role !== 'guest' && <RandomPictureComposer me={me}/>}
    {posts.length ? posts.map(p => <PostCard key={p.id} post={p}/>) : <div className="flex flex-col items-center px-8 py-20 text-center text-white/45"><Camera size={34} className="mb-3"/><p className="font-semibold text-white/70">Belum ada foto.</p><p className="mt-1 text-sm">Jadilah yang pertama membagikan RANDOM PICTURE.</p></div>}
  </>;
}
