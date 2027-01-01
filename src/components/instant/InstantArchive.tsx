'use client';
import { Download, Eye, Heart, MessageCircle, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { confirmBox } from '@/lib/dialog';
import { timeAgo } from '@/lib/format';
import { savePhoto } from '@/lib/instantClient';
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

  if (!list.length) return <p className="px-8 py-20 text-center text-sm text-white/50">Belum ada instant. Jepret yang pertama.</p>;
  return (
    <>
      <div className="grid grid-cols-3 gap-1 p-1">
        {list.map((x) => (
          <button key={x.id} onClick={() => setOpen(x)} className="relative aspect-[3/4] overflow-hidden rounded-lg bg-neutral-900" aria-label={`Instant ${x.caption || timeAgo(x.createdAt)}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(x.id)} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2.5 bg-gradient-to-t from-black/80 to-transparent pb-1.5 pt-5 text-[11px] font-bold">
              <span className="flex items-center gap-0.5"><Eye size={12} />{x.viewCount}</span>
              <span className="flex items-center gap-0.5"><Heart size={12} />{x.reactionCount}</span>
              <span className="flex items-center gap-0.5"><MessageCircle size={12} />{x.commentCount}</span>
            </span>
          </button>
        ))}
      </div>
      {open && <Detail key={open.id} item={open} onClose={() => { setOpen(null); router.refresh(); }} onDeleted={() => { setList((l) => l.filter((x) => x.id !== open.id)); setOpen(null); router.refresh(); }} />}
    </>
  );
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
        <div className="relative mx-auto aspect-[3/4] w-full overflow-hidden rounded-3xl bg-neutral-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(item.id)} alt={item.caption || 'Instant'} className="h-full w-full object-cover" />
          {item.caption && <p className="absolute inset-x-4 bottom-4 mx-auto w-fit max-w-[90%] break-words rounded-2xl bg-black/55 px-3.5 py-1.5 text-center text-[15px] font-bold">{item.caption}</p>}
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
