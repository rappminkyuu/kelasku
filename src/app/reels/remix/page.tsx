import { notFound, redirect } from 'next/navigation';
import { ReelRemix } from '@/components/ReelRemix';
import { requireMe } from '@/lib/auth';
import { handleOf } from '@/lib/format';
import { getPost } from '@/lib/queries';

export default async function RemixPage({ searchParams }: { searchParams: { v?: string } }) {
  const v = searchParams.v ?? '';
  const me = await requireMe(`/reels/remix?v=${encodeURIComponent(v)}`);
  if (me.role === 'guest') redirect('/reels');
  const post = (await getPost(me, v))?.post;
  // canRepost = postingan yang memang boleh disebarkan ulang.
  if (!post || post.media?.type !== 'video' || !post.canRepost) notFound();
  return <ReelRemix id={post.id} file={post.media.file} music={post.music ?? null} handle={handleOf(post.author)} />;
}
