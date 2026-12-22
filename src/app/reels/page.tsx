import { ReelsFeed } from '@/components/ReelsFeed';
import { requireMe } from '@/lib/auth';
import { getPost, listReels } from '@/lib/queries';
import { followingIds } from '@/lib/social';

export default async function ReelsPage({ searchParams }: { searchParams: { v?: string; c?: string } }) {
  const v = searchParams.v;
  const c = searchParams.c;
  const me = await requireMe(v ? `/reels?v=${encodeURIComponent(v)}${c ? `&c=${encodeURIComponent(c)}` : ''}` : '/reels');
  const [reels, following] = await Promise.all([listReels(me), me.role === 'guest' ? [] : followingIds(me.id)]);

  // Reel yang dibagikan tapi sudah lama: tetap ditampilkan di urutan pertama.
  if (v && !reels.some((r) => r.id === v)) {
    const data = await getPost(me, v);
    const p = data?.post;
    if (p?.media?.type === 'video' || (p?.media?.type === 'image' && p.music)) reels.unshift(p);
  }
  return <ReelsFeed me={me} reels={reels} following={Array.from(following)} startId={v} startCommentId={c} />;
}