import { Archive } from 'lucide-react';
import Link from 'next/link';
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
      <Header title="Admin" badge right={<Link href="/admin/arsip" aria-label="Arsip RANDOM PICTURE" title="Arsip RANDOM PICTURE" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><Archive size={21} /></Link>} />
      <Link href="/admin/lagu" className="block border-b border-white/10 px-4 py-3 font-bold">♪ Kelola lagu</Link>
      <AdminPanel users={users} meId={me.id} stats={stats} details={details} />
    </>
  );
}
