import { redirect } from 'next/navigation';
import { Composer } from '@/components/Composer';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';

export default async function ComposePage() {
  const me = await requireMe();
  if (me.role === 'guest') redirect('/');
  return (
    <>
      <Header title="Postingan baru" back />
      <Composer me={me} />
    </>
  );
}
