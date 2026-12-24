import { Header } from '@/components/Header';
import { LiveCanvas } from '@/components/LiveCanvas';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function CanvasPage() {
  const me = await requireMe('/canvas');
  return (
    <main>
      <Header title="Live Canvas" back />
      <LiveCanvas canDraw={me.role !== 'guest'} isAdmin={me.role === 'admin'} />
    </main>
  );
}
