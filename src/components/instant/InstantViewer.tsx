'use client';
import { SendHorizonal, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { timeAgo } from '@/lib/format';
import { secureScreen } from '@/lib/instantClient';
import { INSTANT_REACTIONS, MAX_INSTANT_COMMENT } from '@/lib/instantShared';
import type { InstantCard, InstantComment } from '@/lib/instants';
import { Avatar } from '../Avatar';
import { UserName } from '../UserName';

const SWIPE = 90; // jarak geser (px) supaya kartu teratas terlempar

/** Tumpukan foto instant: geser kartu teratas untuk melihat berikutnya. Yang sudah digeser hilang. */
export function InstantViewer({ cards, onClose }: { cards: InstantCard[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(0);
  const [leaving, setLeaving] = useState(0);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<InstantComment[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [pops, setPops] = useState<{ key: number; emoji: string }[]>([]);
  const startX = useRef<number | null>(null);
  const opened = useRef(new Map<string, Promise<string>>());
  const popKey = useRef(0);
  const card = cards[i];

  // Layar diamankan selama tumpukan terbuka, dan foto dibuang dari memori saat ditutup.
  const mounted = useRef(false);
  useEffect(() => {
    const urls = opened.current;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    mounted.current = true;
    void secureScreen(true).catch(() => {});
    return () => {
      mounted.current = false;
      document.body.style.overflow = before;
      // Ditunda sedikit: mode ketat React melepas lalu memasang ulang efek saat pengembangan.
      setTimeout(() => {
        if (mounted.current) return;
        urls.forEach((p) => void p.then((u) => URL.revokeObjectURL(u)).catch(() => {}));
        void secureScreen(false).catch(() => {});
      }, 50);
    };
  }, []);

  useEffect(() => {
    if (!card) return;
    let stop = false;
    setError(''); setText(''); setSent([]); setNote(''); setDrag(0); setLeaving(0);
    // Disimpan per id: server hanya memberi foto sekali, jadi jangan sampai diminta dua kali.
    let p = opened.current.get(card.id);
    if (!p) {
      p = (async () => {
        await secureScreen(true); // harus aktif sebelum foto diminta
        const res = await fetch(`/api/instants/${card.id}/open`, { method: 'POST' });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal membuka foto');
        return URL.createObjectURL(await res.blob());
      })();
      opened.current.set(card.id, p);
    }
    p.then((url) => { if (!stop) setPhoto({ id: card.id, url }); })
      .catch((e) => { if (!stop) setError((e as Error).message || 'Gagal membuka foto'); });
    return () => { stop = true; };
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function next(dir: number) {
    if (leaving) return;
    setLeaving(dir);
    setTimeout(() => (i < cards.length - 1 ? setI(i + 1) : onClose()), 220);
  }

  async function react(emoji: string) {
    const key = ++popKey.current;
    setPops((l) => [...l, { key, emoji }]);
    const res = await fetch(`/api/instants/${card.id}/react`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emoji }),
    }).catch(() => null);
    if (!res?.ok) setNote('Reaksi gagal terkirim');
  }

  async function comment(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setNote('');
    const res = await fetch(`/api/instants/${card.id}/comment`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setNote('Komentar gagal terkirim. Coba lagi.');
    const { comment: c } = (await res.json()) as { comment: InstantComment };
    setSent((l) => [...l, c]);
    setText('');
  }

  if (!card) return null;
  const ready = photo?.id === card.id;
  const x = leaving ? leaving * 600 : drag;
  const behind = cards.slice(i + 1, i + 3);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex select-none flex-col bg-black [-webkit-touch-callout:none]" role="dialog" aria-modal="true" aria-label="Foto instant">
      <div className="mx-auto flex w-full max-w-xl items-center gap-2.5 px-3 pb-2 pt-[max(env(safe-area-inset-top),10px)]">
        <Avatar user={card.author} size={36} />
        <div className="min-w-0 flex-1 leading-tight">
          <UserName user={card.author} className="text-[15px] font-bold" badge={14} />
          <p className="text-[12px] text-white/55">{timeAgo(card.createdAt)} · sekali lihat</p>
        </div>
        <span className="text-[12px] font-bold text-white/45">{i + 1}/{cards.length}</span>
        <button onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={22} /></button>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 items-center justify-center px-5">
        <div className="relative aspect-[3/4] max-h-full w-full">
          {behind.map((c, k) => (
            <div key={c.id} aria-hidden className="absolute inset-0 rounded-3xl border border-white/10 bg-neutral-800" style={{ transform: `rotate(${(k + 1) * (k % 2 ? -4 : 4)}deg) scale(${1 - (k + 1) * 0.04})`, zIndex: 2 - k }} />
          ))}
          <div
            key={card.id}
            className="absolute inset-0 z-10 touch-none overflow-hidden rounded-3xl border border-white/15 bg-neutral-900 shadow-2xl"
            style={{ transform: `translateX(${x}px) rotate(${x / 22}deg)`, opacity: leaving ? 0 : 1, transition: startX.current === null ? 'transform .22s ease, opacity .22s ease' : 'none' }}
            onPointerDown={(e) => { startX.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => { if (startX.current !== null) setDrag(e.clientX - startX.current); }}
            onPointerUp={(e) => {
              if (startX.current === null) return;
              const d = e.clientX - startX.current;
              startX.current = null;
              if (Math.abs(d) > SWIPE) next(Math.sign(d)); else setDrag(0);
            }}
            onPointerCancel={() => { startX.current = null; setDrag(0); }}
          >
            {ready
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photo.url} alt="Foto instant" draggable={false} className="pointer-events-none h-full w-full object-cover" />
              : <p className="grid h-full place-items-center px-6 text-center text-sm text-white/55">{error || 'Membuka…'}</p>}
            {ready && card.caption && (
              <p className="pointer-events-none absolute inset-x-4 bottom-4 mx-auto w-fit max-w-[90%] break-words rounded-2xl bg-black/55 px-3.5 py-1.5 text-center text-[15px] font-bold backdrop-blur">{card.caption}</p>
            )}
            {pops.map((p) => (
              <span key={p.key} aria-hidden className="instant-fly pointer-events-none absolute bottom-6 left-1/2 text-5xl" style={{ animationDuration: '1.3s' }} onAnimationEnd={() => setPops((l) => l.filter((q) => q.key !== p.key))}>{p.emoji}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-xl space-y-2.5 px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">
        {sent.length > 0 && (
          <ul className="max-h-20 space-y-1 overflow-y-auto text-[13px]">
            {sent.map((c) => <li key={c.id} className="break-words"><b>Kamu</b> {c.text}</li>)}
          </ul>
        )}
        {note && <p role="status" className="text-center text-[13px] text-red-400">{note}</p>}
        <div className="flex justify-between">
          {INSTANT_REACTIONS.map((e) => (
            <button key={e} type="button" disabled={!ready} onClick={() => void react(e)} aria-label={`Reaksi ${e}`} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-2xl transition active:scale-125 disabled:opacity-40">{e}</button>
          ))}
        </div>
        <form onSubmit={comment} className="flex items-center gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} disabled={!ready} maxLength={MAX_INSTANT_COMMENT} placeholder={`Komentari ${card.author.name.split(' ')[0]}…`} aria-label="Tulis komentar" className="input flex-1 select-text !rounded-full !py-2.5" />
          <button type="submit" onPointerDown={(e) => e.preventDefault()} disabled={!ready || !text.trim() || busy} aria-label="Kirim komentar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black disabled:opacity-40"><SendHorizonal size={19} /></button>
        </form>
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-white/35"><ShieldCheck size={12} /> Geser fotonya untuk lanjut. Setelah ditutup tidak bisa dilihat lagi.</p>
      </div>
    </div>,
    document.body,
  );
}
