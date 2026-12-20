import { HeartHandshake, PenLine } from 'lucide-react';
import Link from 'next/link';
import { AppreciationWall } from '@/components/AppreciationWall';
import { Header } from '@/components/Header';
import { listLetters, type WallScope } from '@/lib/apresiasi';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ApresiasiPage({ searchParams }: { searchParams: { tab?: string } }) {
  const me = await requireMe('/apresiasi');
  const canWrite = me.role !== 'guest';
  const tab: 'semua' | 'untukku' | 'terkirim' = canWrite && searchParams.tab === 'untukku' ? 'untukku' : canWrite && searchParams.tab === 'terkirim' ? 'terkirim' : 'semua';
  const scope: WallScope = tab === 'untukku' ? 'to' : tab === 'terkirim' ? 'from' : 'all';
  const letters = await listLetters(me, scope);

  const tabLink = (href: string, label: string, active: boolean) => (
    <Link href={href} className={`flex-1 border-b-2 py-3 text-center text-sm font-bold ${active ? 'border-white text-white' : 'border-transparent text-white/50 hover:text-white'}`}>{label}</Link>
  );
  const empty = {
    semua: { title: 'Dindingnya masih kosong.', hint: canWrite ? 'Jadilah yang pertama menulis surat terima kasih untuk temanmu.' : 'Belum ada surat apresiasi.' },
    untukku: { title: 'Belum ada surat untukmu.', hint: 'Surat dari teman-temanmu akan muncul di sini.' },
    terkirim: { title: 'Kamu belum mengirim surat.', hint: 'Tulis ucapan terima kasih untuk temanmu.' },
  }[tab];

  return (
    <>
      <Header title="Appreciation Wall" back />
      <section className="border-b border-white/10 px-4 py-4">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/10"><HeartHandshake size={22} /></div>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold">Dinding apresiasi</p>
            <p className="mt-0.5 text-sm text-white/60">Dinding apresiasi untuk memberikan ucapan terima kasih kepada teman.</p>
          </div>
        </div>
        {canWrite && (
          <Link href="/apresiasi/tulis" className="btn btn-primary mt-4 w-full"><PenLine size={17} /> Tulis surat</Link>
        )}
      </section>
      {canWrite && (
        <div className="flex border-b border-white/10">
          {tabLink('/apresiasi', 'Semua', tab === 'semua')}
          {tabLink('/apresiasi?tab=untukku', 'Untukku', tab === 'untukku')}
          {tabLink('/apresiasi?tab=terkirim', 'Terkirim', tab === 'terkirim')}
        </div>
      )}
      <AppreciationWall letters={letters} emptyTitle={empty.title} emptyHint={empty.hint} />
    </>
  );
}
