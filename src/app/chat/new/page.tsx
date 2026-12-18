import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { NewChat } from '@/components/NewChat';
import { requireMe } from '@/lib/auth';
import { listUsers } from '@/lib/queries';

export default async function NewChatPage() {
  const me = await requireMe('/chat/new');
  if (me.role === 'guest') redirect('/');
  const users = (await listUsers()).filter((u) => u.id !== me.id);
  return (
    <>
      <Header title="Pesan baru" back />
      <NewChat users={users} />
    </>
  );
}
