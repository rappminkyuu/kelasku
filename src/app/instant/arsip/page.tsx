import { Camera } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { InstantArchive } from '@/components/instant/InstantArchive';
import { requireMe } from '@/lib/auth';
import { listMine } from '@/lib/instants';

export const dynamic = 'force-dynamic';

export default async function InstantArchivePage() {
  const me = await requireMe('/instant/arsip');
  if (me.role === 'guest') redirect('/');
  const items = await listMine(me.id);
  return (
    <>
      <Header title="Instant kamu" back right={<Link href="/instant/new" aria-label="Jepret instant" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><Camera size={21} /></Link>} />
      <p className="px-4 py-2 text-xs text-white/45">Hanya kamu yang bisa melihat halaman ini.</p>
      <InstantArchive items={items} />
    </>
  );
}
