import { notFound, redirect } from 'next/navigation';
import { WerewolfRoom } from '@/components/werewolf/Room';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function RoomPage({ params }: { params: { code: string } }) {
  const code = params.code.toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) notFound();
  const me = await requireMe(`/werewolf/${code}`);
  if (me.role === 'guest') redirect('/');
  return <WerewolfRoom code={code} meId={me.id} />;
}
