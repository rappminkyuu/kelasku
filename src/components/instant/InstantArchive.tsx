'use client';
import { Check, Download, Heart, MessageCircle, Sparkles, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { confirmBox } from '@/lib/dialog';
import { timeAgo } from '@/lib/format';
import { savePhoto } from '@/lib/instantClient';
import { makeRecap, RECAP_MAX } from '@/lib/instantRecap';
import { instantShape } from '@/lib/instantShape';
import { uploadMedia } from '@/lib/media';
import type { InstantDetail, InstantMine } from '@/lib/instants';
import { Avatar } from '../Avatar';
import { UserName } from '../UserName';
import { FlyingReactions, type FlyHandle } from './FlyingReactions';

const src = (id: string) => `/api/instants/${id}/photo`;

/** Tempat simpan instant milik sendiri: lihat, unduh, hapus, dan lihat reaksi serta komentar. */
export function InstantArchive({ items }: { items: InstantMine[] }) {
  const router = useRouter();
  const [list, setList] = useState(items);
  const [open, setOpen] = useState<InstantMine | null>(null);

  const [picked, setPicked] = useState<string[] | null>(null); // null = tidak sedang memilih untuk rekap
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const toggle = (id: string) => setPicked((l) => (!l ? l : l.includes(id) ? l.filter((x) => x !== id) : l.length >= RECAP_MAX ? l : [...l, id]));

  async function recap() {
    if (!picked?.length || busy) return;
    if (!(await confirmBox(`Kirim rekap ${picked.length} foto ke story-mu? Semua yang bisa melihat story-mu akan melihat foto ini.`))) return;
    setBusy(true);
    setNote('Membuat rekap…');
    try {
      const blobs = await Promise.all(picked.map(async (id) => {
        const r = await fetch(src(id));
        if (!r.ok) throw new Error('Gagal mengambil foto');
        return r.blob();
      }));
      const media = await uploadMedia(await makeRecap(blobs));
      const res = await fetch('/api/stories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: '', media, mentions: [] }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal mengirim story');
      setPicked(null);
      setNote('Rekap sudah masuk ke story-mu');
    } catch (e) {
      setNote((e as Error).message || 'Gagal membuat rekap');
    }
    setBusy(false);
  }

  if (!list.length) return <p className="px-8 py-20 text-center text-sm text-white/50">Belum ada instant. Jepret yang pertama.</p>;
  return (
    <div className="pb-24">
      {groupByTime(list).map(([title, group]) => (
        <section key={title} className="px-3 pt-3">
          <h2 className="pb-2 text-sm font-extrabold" suppressHydrationWarning>{title}</h2>
          <div className="grid grid-cols-3 gap-2">
            {group.map((x) => {
              const chosen = picked?.includes(x.id);
              return (
                <button key={x.id} onClick={() => (picked ? toggle(x.id) : setOpen(x))} aria-pressed={picked ? chosen : undefined} className="relative aspect-square" aria-label={`Instant ${x.caption || timeAgo(x.createdAt)}`}>
                  <span className="block h-full w-full bg-neutral-900" style={instantShape}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src(x.id)} alt="" loading="lazy" draggable={false} className={`h-full w-full object-cover transition ${chosen ? 'opacity-50' : ''}`} />
                  </span>
                  {picked ? (
                    <span className={`absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full border-2 border-white ${chosen ? 'bg-white text-black' : 'bg-black/40'}`}>{chosen && <Check size={14} strokeWidth={3} />}</span>
                  ) : (x.reactionCount > 0 || x.commentCount > 0) && (
                    <span className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold">
                      {x.reactionCount > 0 && <span className="flex items-center gap-0.5"><Heart size={11} />{x.reactionCount}</span>}
                      {x.commentCount > 0 && <span className="flex items-center gap-0.5"><MessageCircle size={11} />{x.commentCount}</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),14px)+78px)] z-30 mx-auto flex max-w-xl flex-col items-center gap-2 px-4">
        {note && <p role="status" className="rounded-full bg-neutral-800 px-3.5 py-1.5 text-[13px] font-semibold">{note}</p>}
        {picked ? (
          <div className="pointer-events-auto flex gap-2">
            <button onClick={() => setPicked(null)} disabled={busy} className="btn btn-ghost !bg-neutral-800">Batal</button>
            <button onClick={() => void recap()} disabled={!picked.length || busy} className="btn btn-primary shadow-xl">Kirim ke story ({picked.length}/{RECAP_MAX})</button>
          </div>
        ) : (
          <button onClick={() => { setPicked([]); setNote(''); }} className="btn btn-primary pointer-events-auto shadow-xl"><Sparkles size={17} /> Buat rekap</button>
        )}
      </div>
      {open && <Detail key={open.id} item={open} onClose={() => { setOpen(null); router.refresh(); }} onDeleted={() => { setList((l) => l.filter((x) => x.id !== open.id)); setOpen(null); router.refresh(); }} />}
    </div>
  );
}

/** Kelompok "Hari ini", "Bulan ini", lalu per tahun (daftar sudah urut terbaru dulu). */
function groupByTime(list: InstantMine[]): [string, InstantMine[]][] {
  const now = new Date();
  const out = new Map<string, InstantMine[]>();
  for (const x of list) {
    const d = new Date(x.createdAt);
    const key = d.toDateString() === now.toDateString() ? 'Hari ini'
      : d.getFullYear() !== now.getFullYear() ? String(d.getFullYear())
      : d.getMonth() === now.getMonth() ? 'Bulan ini' : 'Tahun ini';
    (out.get(key) ?? out.set(key, []).get(key)!).push(x);
  }
  return [...out.entries()];
}

function Detail({ item, onClose, onDeleted }: { item: InstantMine; onClose: () => void; onDeleted: () => void }) {
  const [detail, setDetail] = useState<InstantDetail | null>(null);
  const [note, setNote] = useState('');
  const fly = useRef<FlyHandle>(null);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let stop = false;
    // Saat dibuka semua reaksi beterbangan; selama terbuka, reaksi baru ikut terbang.
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/instants/${item.id}`, { cache: 'no-store' }).catch(() => null);
      if (!res?.ok || stop) return;
      const d = ((await res.json()) as { detail: InstantDetail }).detail;
      setDetail(d);
      const fresh = d.reactions.filter((r) => !seen.current.has(`${r.user.id}:${r.emoji}:${r.at}`));
      fresh.forEach((r) => seen.current.add(`${r.user.id}:${r.emoji}:${r.at}`));
      fly.current?.fly(fresh.map((r) => r.emoji));
    };
    void load();
    const t = setInterval(() => void load(), 4000);
    return () => { stop = true; clearInterval(t); document.body.style.overflow = before; };
  }, [item.id]);

  async function download() {
    setNote('Menyimpan…');
    try {
      const res = await fetch(src(item.id));
      if (!res.ok) throw new Error('Gagal mengambil foto');
      setNote(await savePhoto(await res.blob(), `instant-${item.createdAt}.jpg`));
    } catch (e) {
      setNote((e as Error).message || 'Gagal menyimpan');
    }
  }

  async function remove() {
    if (!(await confirmBox('Hapus instant ini selamanya? Teman yang belum melihat tidak akan bisa membukanya.'))) return;
    const res = await fetch(`/api/instants/${item.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) onDeleted(); else setNote('Gagal menghapus');
  }

  return createPortal(
    <div className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-black" role="dialog" aria-modal="true" aria-label="Detail instant">
      <div className="mx-auto max-w-xl px-4 pb-[max(env(safe-area-inset-bottom),24px)] pt-[max(env(safe-area-inset-top),10px)]">
        <div className="flex items-center justify-between pb-2">
          <p className="text-sm font-bold" suppressHydrationWarning>{timeAgo(item.createdAt)}</p>
          <button onClick={onClose} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X size={22} /></button>
        </div>
        <div className="relative mx-auto aspect-square w-full">
          <div className="relative h-full w-full bg-neutral-900" style={instantShape}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(item.id)} alt={item.caption || 'Instant'} className="h-full w-full object-cover" />
            {item.caption && <p className="absolute inset-x-4 bottom-8 mx-auto w-fit max-w-[80%] break-words rounded-2xl bg-black/55 px-3.5 py-1.5 text-center text-[15px] font-bold">{item.caption}</p>}
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <button onClick={() => void download()} className="btn btn-primary flex-1"><Download size={17} /> Unduh</button>
          <button onClick={() => void remove()} className="btn btn-danger"><Trash2 size={17} /> Hapus</button>
        </div>
        {note && <p role="status" className="mt-2 text-center text-[13px] text-white/70">{note}</p>}

        {!detail ? <p className="py-6 text-center text-sm text-white/50">Memuat…</p> : (
          <>
            <h2 className="mt-5 text-sm font-extrabold">Reaksi ({detail.reactions.length})</h2>
            {detail.reactions.length > 0 && (
              <button onClick={() => fly.current?.fly(detail.reactions.map((r) => r.emoji))} className="mt-2 flex max-w-full flex-wrap gap-1.5 text-left" aria-label="Terbangkan reaksi lagi">
                {detail.reactions.map((r) => (
                  <span key={`${r.user.id}${r.emoji}`} className="flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-2.5 text-[13px] font-bold"><Avatar user={r.user} size={22} />{r.user.name.split(' ')[0]} {r.emoji}</span>
                ))}
              </button>
            )}

            <h2 className="mt-5 text-sm font-extrabold">Komentar ({detail.comments.length})</h2>
            <ul className="mt-1">
              {detail.comments.map((c) => (
                <li key={c.id} className="flex gap-2.5 py-2">
                  <Avatar user={c.user} size={34} />
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="flex items-center gap-1.5 text-[13px]"><UserName user={c.user} className="font-bold" badge={12} /><span className="text-white/40">{timeAgo(c.createdAt)}</span></p>
                    <p className="whitespace-pre-wrap break-words text-[14px]">{c.text}</p>
                  </div>
                </li>
              ))}
              {!detail.comments.length && <li className="py-2 text-sm text-white/45">Belum ada komentar.</li>}
            </ul>

            <h2 className="mt-4 text-sm font-extrabold">Dilihat oleh ({detail.viewers.length})</h2>
            <ul className="mt-1">
              {detail.viewers.map((v) => (
                <li key={v.user.id} className="flex items-center gap-2.5 py-1.5">
                  <Avatar user={v.user} size={30} />
                  <UserName user={v.user} className="text-[14px] font-bold" badge={12} />
                  <span className="ml-auto text-[12px] text-white/40">{timeAgo(v.at)}</span>
                </li>
              ))}
              {!detail.viewers.length && <li className="py-2 text-sm text-white/45">Belum ada yang melihat.</li>}
            </ul>
          </>
        )}
      </div>
      <FlyingReactions ref={fly} />
    </div>,
    document.body,
  );
}
