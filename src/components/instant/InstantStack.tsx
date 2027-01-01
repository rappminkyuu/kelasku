'use client';
import { Archive, Camera } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { canViewInstant, isApk } from '@/lib/instantClient';
import type { InstantCard } from '@/lib/instants';
import { instantShape } from '@/lib/instantShape';
import { Avatar } from '../Avatar';
import { FlyingReactions, type FlyHandle } from './FlyingReactions';
import { InstantViewer } from './InstantViewer';

const POLL = 8000;

/** Baris instant di Beranda: tumpukan foto masuk, tombol kamera, dan tempat simpan. */
export function InstantStack() {
  const [inbox, setInbox] = useState<InstantCard[]>([]);
  const [open, setOpen] = useState<InstantCard[] | null>(null);
  const [note, setNote] = useState('');
  const fly = useRef<FlyHandle>(null);

  const load = useCallback(async () => {
    if (document.hidden) return;
    const [a, b] = await Promise.all([
      fetch('/api/instants', { cache: 'no-store' }).catch(() => null),
      fetch('/api/instants/burst', { method: 'POST' }).catch(() => null),
    ]);
    if (a?.ok) setInbox((await a.json()).inbox);
    if (b?.ok) fly.current?.fly((await b.json()).emojis);
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), POLL);
    document.addEventListener('visibilitychange', load);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, [load]);

  function view() {
    if (!inbox.length) return;
    // Jangan buka (dan menghanguskan) foto di perangkat yang tidak bisa memblokir screenshot.
    if (!canViewInstant()) {
      return setNote(isApk() ? 'APK-mu versi lama. Pasang APK terbaru untuk membuka instant.' : 'Instant hanya bisa dibuka di aplikasi KelasKu (APK), supaya tidak bisa di-screenshot.');
    }
    setNote('');
    setOpen(inbox);
  }

  return (
    <div className="border-b border-white/10 px-4 py-3">
      <div className="flex items-center gap-4">
        <button type="button" onClick={view} disabled={!inbox.length} className="flex min-w-0 flex-1 items-center gap-4 text-left disabled:cursor-default" aria-label={inbox.length ? `Buka ${inbox.length} foto instant` : 'Belum ada foto instant'}>
          <span className="relative ml-1 block h-14 w-14 shrink-0">
            <span aria-hidden className="absolute inset-0 -rotate-12 bg-neutral-700" style={instantShape} />
            <span aria-hidden className="absolute inset-0 rotate-12 bg-neutral-600" style={instantShape} />
            <span className="absolute inset-0 grid place-items-center bg-neutral-800" style={instantShape}>
              {inbox[0] ? <Avatar user={inbox[0].author} size={32} /> : <Camera size={18} className="text-white/40" />}
            </span>
            {inbox.length > 0 && <span key={inbox.length} className="pop absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-extrabold text-black ring-2 ring-black">{inbox.length}</span>}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-sm font-extrabold">Instant</span>
            <span className="block truncate text-xs text-white/50">
              {inbox.length ? `Baru dari ${[...new Set(inbox.map((c) => c.author.name.split(' ')[0]))].slice(0, 2).join(', ')}` : 'Belum ada foto baru'}
            </span>
          </span>
        </button>
        <Link href="/instant/arsip" aria-label="Tempat simpan instant" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 text-white/80"><Archive size={20} /></Link>
        <Link href="/instant/new" aria-label="Jepret instant" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90"><Camera size={22} /></Link>
      </div>
      {note && <p role="status" className="mt-2 text-xs text-white/70">{note}</p>}
      {open && <InstantViewer cards={open} onClose={() => { setOpen(null); setInbox((l) => l.filter((c) => !open.some((o) => o.id === c.id))); void load(); }} />}
      <FlyingReactions ref={fly} />
    </div>
  );
}
