import { redirect } from 'next/navigation';
import { ActivityFeed } from '@/components/ActivityFeed';
import { Header } from '@/components/Header';
import { listActivities } from '@/lib/activity';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AktivitasPage() {
  const me = await requireMe('/chat/aktivitas');
  if (me.role === 'guest') redirect('/');
  const { items, unread } = await listActivities(me.id, 100);
  return (
    <>
      <Header title="Aktivitas" back />
      <ActivityFeed initial={items} unread={unread} />
    </>
  );
}
