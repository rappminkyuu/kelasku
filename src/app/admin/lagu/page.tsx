import { redirect } from 'next/navigation';
import { SongAdmin } from '@/components/SongAdmin';
import { requireMe } from '@/lib/auth';

export default async function Page() {
  if ((await requireMe()).role !== 'admin') redirect('/');
  return <SongAdmin />;
}
