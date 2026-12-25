import { usedReward } from '@/lib/event-db';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { ProfileHeader } from '@/components/ProfileHeader';
import { ProfileTabs } from '@/components/ProfileTabs';
import { requireMe } from '@/lib/auth';
import { listActedFilms, listFavoriteFilms } from '@/lib/films';
import { getUser, listPosts, listReposts } from '@/lib/queries';
import { profileStats } from '@/lib/social';

export default async function UserPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/u/${params.id}`);
  if (me.id === params.id) redirect('/profile');
  const user = await getUser(params.id);
  if (!user) notFound();
  const [posts, reposts, films, acted, stats] = await Promise.all([listPosts(me, user.id), listReposts(me, user.id), listFavoriteFilms(me, user.id), listActedFilms(me, user.id), profileStats(me.id, user.id)]);

  return (
    <>
      <Header title={user.name} back badge={user.role === 'admin'} />
      <ProfileHeader reward={await usedReward(user.id)} user={user} stats={stats} canInteract={me.role !== 'guest'} />
      <ProfileTabs user={user} posts={posts} reposts={reposts} films={films} acted={acted} own={false} />
    </>
  );
}
