'use client';
import { confirmBox } from '@/lib/dialog';
import { Eye, Heart, SendHorizonal, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { timeAgo } from '@/lib/format';
import { mediaUrl } from '@/lib/media';
import type { StoryItem, StoryViewer as Viewer } from '@/lib/stories';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { UserName } from './UserName';

const PHOTO_MS = 5000;
const REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '👏'];

export function StoryViewer({
  stories, owner, me, nextIds = [], archive = false, startIndex = 0, onClose,
}: {
  stories: StoryItem[]; owner: PublicUser; me: PublicUser; nextIds?: string[];
  /** Mode arsip: tidak mencatat tayangan dan tidak lanjut ke orang lain. */
  archive?: boolean; startIndex?: number; onClose?: () => void;
}) {
  const router = useRouter();
  const [list, setList] = useState(stories);
  const [i, setI] = useState(Math.min(startIndex, stories.length - 1));
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [muted, setMuted] = useState(false);
  const [viewers, setViewers] = useState<Viewer[] | null>(null);
  const [mine, setMine] = useState<Record<string, string | null>>(() => Object.fromEntries(stories.map((s) => [s.id, s.reaction])));
  const [reply, setReply] = useState('');
  const [typing, setTyping] = useState(false);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const skipTap = useRef(false); // ketukan untuk menutup keyboard tidak boleh ganti story
  const video = useRef<HTMLVideoElement>(null);
  const pausedRef = useRef(false);
  const downAt = useRef(0);
  const s = list[i];
  const isOwner = s?.mine ?? false;
  const paused = held || sheet || typing;
  pausedRef.current = paused;

  const finish = useCallback(() => {
    if (onClose) return onClose();
    if (!archive && nextIds.length) return router.replace(`/story/${nextIds[0]}`);
    router.push('/');
    router.refresh();
  }, [onClose, archive, nextIds, router]);

  const next = useCallback(() => (i < list.length - 1 ? setI(i + 1) : finish()), [i, list.length, finish]);
  const prev = useCallback(() => { if (i > 0) setI(i - 1); else setProgress(0); }, [i]);
  const nextRef = useRef(next);
  nextRef.current = next;

  useEffect(() => { setReply(''); setNote(''); setTyping(false); }, [s?.id]);

  // Catat tayangan.
  useEffect(() => {
    if (s && !archive && !s.mine && me.role !== 'guest') void fetch(`/api/stories/${s.id}/view`, { method: 'POST' }).catch(() => {});
  }, [s?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Foto: hitung mundur 5 detik (berhenti saat ditahan / panel terbuka).
  useEffect(() => {
    setProgress(0);
    if (!s || s.media.type === 'video') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (t: number) => {
      if (!pausedRef.current) acc += t - last;
      last = t;
      const p = Math.min(1, acc / PHOTO_MS);
      setProgress(p);
      if (p >= 1) return nextRef.current();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [s?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Video: putar otomatis; kalau browser menolak bersuara, putar tanpa suara.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (paused) return v.pause();
    v.play().catch(() => { setMuted(true); v.muted = true; v.play().catch(() => {}); });
  }, [s?.id, paused]);

  async function react(emoji: string) {
    if (!s || isOwner || me.role === 'guest') return;
    const id = s.id;
    const was = mine[id] ?? null;
    setMine((m) => ({ ...m, [id]: was === emoji ? null : emoji }));
    const res = await fetch(`/api/stories/${id}/like`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emoji }),
    }).catch(() => null);
    const d = res?.ok ? ((await res.json()) as { reaction: string | null }) : null;
    setMine((m) => ({ ...m, [id]: d ? d.reaction : was }));
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    const text = reply.trim();
    if (!text || sending) return;
    setSending(true);
    const res = await fetch(`/api/stories/${s.id}/reply`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
    }).catch(() => null);
    setSending(false);
    if (res?.ok) {
      setReply('');
      setNote('Balasan terkirim ke DM');
      (document.activeElement as HTMLElement | null)?.blur();
      setTimeout(() => setNote(''), 2500);
    } else {
      setNote('Balasan gagal terkirim. Coba lagi.');
    }
  }

  async function openViewers() {
    setSheet(true);
    setViewers(null);
    const res = await fetch(`/api/stories/${s.id}/viewers`, { cache: 'no-store' }).catch(() => null);
    setViewers(res?.ok ? ((await res.json()).viewers as Viewer[]) : []);
  }

  async function remove() {
    if (!(await confirmBox(archive ? 'Hapus story ini dari arsip? Tidak bisa dikembalikan.' : 'Hapus story ini?'))) return;
    setHeld(true);
    const res = await fetch(`/api/stories/${s.id}`, { method: 'DELETE' }).catch(() => null);
    setHeld(false);
    if (!res?.ok) return;
    const rest = list.filter((x) => x.id !== s.id);
    if (!rest.length) return finish();
    setList(rest);
    setI(Math.min(i, rest.length - 1));
    router.refresh();
  }

  if (!s) return null;
  const down = () => { downAt.current = Date.now(); skipTap.current = typing; setHeld(true); };
  const up = (e: React.PointerEvent) => {
    setHeld(false);
    if (skipTap.current) return (document.activeElement as HTMLElement | null)?.blur();
    if (Date.now() - downAt.current > 250) return; // ditahan = jeda, bukan ketuk
    const x = e.clientX / window.innerWidth;
    if (x < 0.33) prev();
    else next();
  };
  const likeCount = list.find((x) => x.id === s.id)?.likeCount ?? 0;

  return (
    <div className="fixed inset-0 z-[60] bg-black select-none" role="dialog" aria-modal="true" aria-label="Story">
      <div className="mx-auto flex h-dvh max-w-xl items-center justify-center bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.media.type === 'image' ? <img key={s.id} src={mediaUrl(s.media.file)} alt="" draggable={false} className="h-full w-full object-contain" />
          : <video
              key={s.id}
              ref={video}
              src={mediaUrl(s.media.file)}
              playsInline
              muted={muted}
              preload="auto"
              onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProgress(v.currentTime / v.duration); }}
              onEnded={next}
              className="h-full w-full object-contain"
            />}
      </div>

      {/* Lapisan ketuk: kiri = sebelumnya, kanan = berikutnya, tahan = jeda */}
      <div className="absolute inset-0 touch-none" onPointerDown={down} onPointerUp={up} onPointerCancel={() => setHeld(false)} onPointerLeave={() => setHeld(false)} />

      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-xl bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-[max(env(safe-area-inset-top),10px)]">
        <div className="flex gap-1">
          {list.map((x, idx) => (
            <div key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
              <div className="h-full bg-white" style={{ width: `${idx < i ? 100 : idx === i ? progress * 100 : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="pointer-events-auto mt-2.5 flex items-center gap-2.5">
          <Avatar user={owner} size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <UserName user={owner} className="text-[15px] font-bold" badge={14} />
            <p className="text-[12px] text-white/70" suppressHydrationWarning>
              {timeAgo(s.createdAt)}{archive && !s.active ? ' · berakhir' : ''}
            </p>
          </div>
          {s.media.type === 'video' && (
            <button onClick={() => { setMuted((m) => !m); if (video.current) video.current.muted = !muted; }} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          )}
          {(isOwner || me.role === 'admin') && (
            <button onClick={remove} aria-label="Hapus story" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><Trash2 size={19} /></button>
          )}
          <button onClick={finish} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={22} /></button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-xl flex-col items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-12">
        {s.text && <p className="pointer-events-auto max-w-full whitespace-pre-wrap break-words text-center text-[16px] font-semibold leading-snug drop-shadow">{s.text}</p>}
        {isOwner ? (
          <button onClick={openViewers} className="pointer-events-auto flex items-center gap-3 rounded-full bg-white/10 px-4 py-2 text-sm font-bold backdrop-blur hover:bg-white/15">
            <span className="flex items-center gap-1.5"><Eye size={17} /> {s.viewCount}</span>
            <span className="flex items-center gap-1.5"><Heart size={16} /> {likeCount}</span>
          </button>
        ) : me.role !== 'guest' && !archive ? (
          <div className="pointer-events-auto flex w-full flex-col gap-2.5">
            {note && <p role="status" className="text-center text-[13px] font-semibold">{note}</p>}
            <div className="flex justify-between">
              {REACTIONS.map((e) => (
                <button key={e} type="button" onClick={() => void react(e)} aria-pressed={mine[s.id] === e} aria-label={`Reaksi ${e}`} className={`grid h-11 w-11 place-items-center rounded-full text-2xl transition active:scale-90 ${mine[s.id] === e ? 'bg-white/30 ring-1 ring-white' : 'bg-white/10'}`}>
                  {e}
                </button>
              ))}
            </div>
            <form onSubmit={sendReply} className="flex items-center gap-2">
              <input value={reply} onChange={(e) => setReply(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={2000} placeholder="Balas story…" aria-label="Balas story" className="input flex-1 select-text !rounded-full !py-2.5" />
              <button type="submit" onPointerDown={(e) => e.preventDefault()} disabled={!reply.trim() || sending} aria-label="Kirim balasan" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black disabled:opacity-40">
                <SendHorizonal size={19} />
              </button>
            </form>
          </div>
        ) : null}
      </div>

      {sheet && (
        <div className="absolute inset-0 z-10 flex items-end justify-center">
          <button aria-label="Tutup" onClick={() => setSheet(false)} className="absolute inset-0 bg-black/60" />
          <div className="rise relative flex max-h-[70dvh] w-full max-w-xl flex-col rounded-t-3xl border-t border-white/10 bg-neutral-950">
            <div className="flex items-center justify-between px-5 pt-4">
              <h2 className="text-lg font-extrabold">Dilihat oleh {viewers ? viewers.length : s.viewCount}</h2>
              <button onClick={() => setSheet(false)} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
            </div>
            <ul className="flex-1 overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-2">
              {viewers === null && <li className="py-6 text-center text-sm text-white/50">Memuat…</li>}
              {viewers?.length === 0 && <li className="py-6 text-center text-sm text-white/50">Belum ada yang melihat.</li>}
              {viewers?.map((v) => (
                <li key={v.user.id} className="flex items-center gap-3 py-2">
                  <Avatar user={v.user} size={40} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <UserName user={v.user} className="font-bold" />
                    <p className="text-[12px] text-white/45" suppressHydrationWarning>{timeAgo(v.at)}</p>
                  </div>
                  {v.reaction && <span className="text-xl">{v.reaction}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
