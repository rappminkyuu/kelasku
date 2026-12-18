import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { NewChannelForm } from '@/components/NewChannelForm';
import { requireMe } from '@/lib/auth';

export default async function NewChannelPage() {
  const me = await requireMe('/saluran/new');
  if (me.role === 'guest') redirect('/');
  return (
    <>
      <Header title="Saluran baru" back />
      <NewChannelForm />
    </>
  );
}
