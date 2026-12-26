import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Replay } from '@/components/werewolf/Replay';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ReplayPage({ params }: { params: { id: string } }) {
  const me = await requireMe('/werewolf');
  if (me.role === 'guest') redirect('/');
  return (
    <main>
      <Header title="Replay" back />
      <Replay id={params.id} />
    </main>
  );
}
