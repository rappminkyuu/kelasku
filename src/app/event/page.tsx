import Link from 'next/link';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { EVENTS } from '@/lib/events';

export default async function EventsPage() {
  await requireMe('/event');
  return (
    <main className="pb-24">
      <Header title="Event" back />
      <div className="space-y-4 p-4">
        {EVENTS.map((e) => (
          <Link key={e.id} href={`/event/${e.id}`} className="block overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.cover} alt="" className="w-full" />
            <div className="p-4">
              <h2 className="text-lg font-extrabold">{e.title} <span className="text-xs text-white/50">{e.open ? 'Berlangsung' : 'Selesai'}</span></h2>
              <p className="text-sm text-white/60">{e.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
