import { redirect } from 'next/navigation';
import { InstantCamera } from '@/components/instant/InstantCamera';
import { requireMe } from '@/lib/auth';

export default async function NewInstantPage() {
  const me = await requireMe('/instant/new');
  if (me.role === 'guest') redirect('/');
  return <InstantCamera />;
}
