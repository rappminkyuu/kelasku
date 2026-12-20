'use client';
import { Shuffle, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { mediaUrl } from '@/lib/media';

interface Pick { id: string; file: string; w?: number; h?: number }

/** Tombol "Foto acak": menampilkan satu foto RANDOM PICTURE secara acak, bisa diacak lagi. */
export function RandomShuffle() {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [empty, setEmpty] = useState(false);
  const [busy, setBusy] = useState(false);

  async function roll() {
    if (busy) return;
    setBusy(true);
    const res = await fetch(`/api/random-picture/random${pick ? `?not=${pick.id}` : ''}`, { cache: 'no-store' }).catch(() => null);
    const data = res?.ok ? await res.json() : null;
    if (data?.post) { setPick(data.post); setEmpty(false); }
    else if (!pick) setEmpty(true);
    setBusy(false);
  }

  if (!open) {
    return <button type="button" onClick={() => { setOpen(true); roll(); }} className="btn btn-ghost !py-2"><Shuffle size={16} /> Foto acak</button>;
  }
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="flex items-center justify-between px-3 py-2">
        <p className="text-sm font-bold">Foto acak</p>
        <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10"><X size={17} /></button>
      </div>
      {empty ? <p className="px-4 pb-4 text-sm text-white/50">Belum ada foto untuk diacak.</p> : pick && (
        <Link href={`/post/${pick.id}`} className="block bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl(pick.file)} alt="Foto acak" style={pick.w && pick.h ? { aspectRatio: `${pick.w} / ${pick.h}` } : undefined} className="max-h-[70vh] w-full object-contain" />
        </Link>
      )}
      <div className="flex gap-2 p-3">
        <button type="button" onClick={roll} disabled={busy} className="btn btn-primary !py-2"><Shuffle size={16} /> {busy ? 'Mengacak…' : 'Acak lagi'}</button>
        {pick && <Link href={`/post/${pick.id}`} className="btn btn-ghost !py-2">Buka postingan</Link>}
      </div>
    </div>
  );
}
