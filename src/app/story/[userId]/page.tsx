import { redirect } from 'next/navigation';
import { StoryViewer } from '@/components/StoryViewer';
import { requireMe } from '@/lib/auth';
import { getUser } from '@/lib/queries';
import { getStories, listRings } from '@/lib/stories';

export const dynamic = 'force-dynamic';

export default async function StoryPage({ params }: { params: { userId: string } }) {
  const me = await requireMe(`/story/${params.userId}`);
  const [owner, stories, rings] = await Promise.all([getUser(params.userId), getStories(me.id, params.userId), listRings(me.id)]);
  if (!owner || !stories.length) redirect('/');
  // Lanjut otomatis ke story orang berikutnya (urutan sama dengan di beranda).
  const order = rings.map((r) => r.user.id);
  const nextIds = order.slice(order.indexOf(params.userId) + 1);
  // Mulai dari story pertama yang belum dilihat tidak bisa diketahui di sini, jadi selalu dari awal.
  return <StoryViewer key={params.userId} stories={stories} owner={owner} me={me} nextIds={nextIds} />;
}
