import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { WerewolfHome } from '@/components/werewolf/Home';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function WerewolfPage() {
  const me = await requireMe('/werewolf');
  if (me.role === 'guest') redirect('/');
  return (
    <main>
      <Header title="🐺 Werewolf" back />
      <WerewolfHome meId={me.id} />
    </main>
  );
}
