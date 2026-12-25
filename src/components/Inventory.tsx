'use client';
import { Ban, Package, Store } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { inventory } from '@/lib/event-db';

export function Inventory({ owned, frame, cover }: Awaited<ReturnType<typeof inventory>>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function equip(slot: 'frame' | 'cover', event: string | null) {
    setBusy(true); setError('');
    const res = await fetch('/api/inventory', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, event }) }).catch(() => null);
    if (res?.ok) router.refresh();
    else setError('Gagal memasang, coba lagi');
    setBusy(false);
  }

  return (
    <div className="border-b border-white/10 p-3">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 py-2.5 text-sm font-extrabold">
        <Package size={18} /> Inventory border & sampul
      </button>
      {open && ([['frame', 'Border foto profil', frame], ['cover', 'Dekorasi sampul', cover]] as const).map(([slot, label, current]) => (
        <div key={slot} className="mt-3">
          <p className="mb-1.5 text-sm font-bold">{label}</p>
          <div className="flex gap-2 overflow-x-auto">
            {[null, ...owned.filter((o) => o[slot])].map((e) => {
              const on = (e?.id ?? null) === current;
              return (
                <button key={e?.id ?? 'none'} onClick={() => equip(slot, e?.id ?? null)} disabled={busy} aria-pressed={on}
                  className={`grid h-24 w-28 shrink-0 place-items-center rounded-xl border-2 p-1 text-[11px] font-bold ${on ? 'border-white bg-white/10' : 'border-white/10'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {e ? <img src={e[slot]} alt="" className="max-h-16 max-w-full" /> : <Ban size={24} className="text-white/40" />}
                  <span>{e?.title ?? 'Tanpa'}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {open && !owned.length && <p className="mt-2 text-sm text-white/50">Belum punya apa-apa. Klaim di halaman Event atau beli di Toko.</p>}
      {open && (
        <Link href="/toko" className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-sm font-extrabold">
          <Store size={18} /> Toko Border
        </Link>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
