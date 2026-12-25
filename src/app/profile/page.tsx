import { Inventory } from '@/components/Inventory';
import { equipped, inventory } from '@/lib/event-db';
import { UserRound } from 'lucide-react';
import { Header } from '@/components/Header';
import { LogoutButton } from '@/components/LogoutButton';
import { ProfileHeader } from '@/components/ProfileHeader';
import { ProfileTabs } from '@/components/ProfileTabs';
import { requireMe } from '@/lib/auth';
import { listActedFilms, listFavoriteFilms } from '@/lib/films';
import { listPosts, listReposts } from '@/lib/queries';
import { getDetail, formatBirth } from '@/lib/siswa';
import { profileStats } from '@/lib/social';

export default async function ProfilePage() {
  const me = await requireMe();

  if (me.role === 'guest') {
    return (
      <>
        <Header title="Profil" />
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <div className="mb-4 grid h-20 w-20 place-items-center rounded-full bg-white/10"><UserRound size={36} /></div>
          <h2 className="text-xl font-extrabold">Kamu masuk sebagai tamu</h2>
          <p className="mb-6 mt-2 max-w-xs text-white/60">Tamu tidak punya profil dan tidak bisa memposting atau posting ulang. Masuk sebagai siswa untuk punya profil sendiri.</p>
          <LogoutButton label="Masuk sebagai siswa" primary />
        </div>
      </>
    );
  }

  const [posts, reposts, films, acted, stats, detail] = await Promise.all([listPosts(me, me.id), listReposts(me, me.id), listFavoriteFilms(me, me.id), listActedFilms(me, me.id), profileStats(me.id, me.id), getDetail(me.id)]);
  return (
    <>
      <Header title="Profil" />
      <ProfileHeader reward={await equipped(me.id)} user={me} stats={stats} own birth={detail.birthDate ? formatBirth(detail.birthDate) : undefined} />
      <Inventory {...await inventory(me.id)} />
      <ProfileTabs
        user={me}
        posts={posts}
        reposts={reposts}
        films={films}
        acted={acted}
        own
      />
    </>
  );
}
