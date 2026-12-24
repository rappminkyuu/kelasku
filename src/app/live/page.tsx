import { Header } from '@/components/Header';
import { LiveFeed } from '@/components/LiveFeed';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LivePage() {
  const me = await requireMe('/live');
  return (
    <main>
      <Header title="Event Live" back />
      <LiveFeed meId={me.id} canPost={me.role !== 'guest'} isAdmin={me.role === 'admin'} />
    </main>
  );
}
