import { redirect } from 'next/navigation';
import { NewStoryForm } from '@/components/NewStoryForm';
import { requireMe } from '@/lib/auth';

export default async function NewStoryPage() {
  const me = await requireMe('/story/new');
  if (me.role === 'guest') redirect('/');
  return <NewStoryForm meId={me.id} />;
}