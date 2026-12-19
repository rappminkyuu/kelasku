import { redirect } from 'next/navigation';
import { AdminPanel } from '@/components/AdminPanel';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getStats, listUsers } from '@/lib/queries';
import { listDetails } from '@/lib/siswa';

export default async function AdminPage() {
  const me = await requireMe();
  if (me.role !== 'admin') redirect('/');
  const [users, stats, details] = await Promise.all([listUsers(), getStats(), listDetails()]);
  return (
    <>
      <Header title="Admin" badge />
      <AdminPanel users={users} meId={me.id} stats={stats} details={details} />
    </>
  );
}
