import { FriendList } from '@/components/FriendList';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { listUsers } from '@/lib/queries';
import { followingIds } from '@/lib/social';

export default async function SiswaPage() {
  const me = await requireMe('/siswa');
  const canFollow = me.role !== 'guest';
  const [users, following] = await Promise.all([listUsers(), canFollow ? followingIds(me.id) : []]);
  return (
    <>
      <Header title="Teman sekelas" />
      <FriendList users={users} meId={me.id} canFollow={canFollow} followingIds={following} />
    </>
  );
}
