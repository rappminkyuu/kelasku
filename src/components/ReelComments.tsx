'use client';
import { Heart, Send, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { timeAgo } from '@/lib/format';
import type { CommentView, PostView } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { RichText } from './RichText';
import { StickerImage, StickerPick } from './Stickers';
import { UserName } from './UserName';

function Row({ c, onReply }: { c: CommentView; onReply: (comment: CommentView) => void }) {
  const [liked, setLiked] = useState(c.liked);
  const [n, setN] = useState(c.likeCount);

  async function like() {
    const next = !liked;
    setLiked(next);
    setN((x) => x + (next ? 1 : -1));
    const res = await fetch(`/api/comments/${c.id}/like`, { method: 'POST' }).catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      setLiked(d.liked);
      setN(d.count);
    } else {
      setLiked(!next);
      setN((x) => x + (next ? -1 : 1));
    }
  }

  return (
    <div className="flex gap-3 px-4 py-2.5">
      <Avatar user={c.author} size={34} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[13px]">
          <UserName user={c.author} className="font-bold" badge={14} />
          <span className="text-white/45" suppressHydrationWarning>{timeAgo(c.createdAt)}</span>
        </p>
        <div className="whitespace-pre-wrap break-words text-[14px] leading-snug">
          {c.sticker ? <StickerImage file={c.sticker} /> : <RichText text={c.text} />}
        </div>
        <div className="mt-1 flex items-center gap-3">
          <button type="button" onClick={() => onReply(c)} className="text-[11px] font-semibold text-white/45 hover:text-white/80">
            Balas
          </button>
          {c.replyCount > 0 && <span className="text-[11px] text-white/35">{c.replyCount} balasan</span>}
        </div>
      </div>
      <button onClick={like} aria-pressed={liked} aria-label={liked ? 'Batal suka' : 'Suka'} className="flex w-9 shrink-0 flex-col items-center gap-0.5 pt-1 text-white/55 active:scale-90">
        <Heart size={16} fill={liked ? '#ff3040' : 'none'} className={liked ? 'text-[#ff3040]' : ''} />
        <span className="text-[11px]">{n || ''}</span>
      </button>
    </div>
  );
}

/** Panel komentar dari bawah, seperti di Reels Instagram. */
export function ReelComments({ post, me, onClose, onAdded }: {
  post: PostView; me: PublicUser; onClose: () => void; onAdded: () => void;
}) {
  const [list, setList] = useState<CommentView[] | null>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/reels/${post.id}/comments`, { cache: 'no-store' }).catch(() => null);
    if (res?.ok) setList((await res.json()).comments);
    else setList((l) => l ?? []);
  }, [post.id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  async function send(e?: React.FormEvent, sticker?: string) {
    e?.preventDefault();
    if (busy || (!sticker && !text.trim())) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/posts/${post.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sticker ? { sticker, parentId: replyTo?.id ?? null } : { text, parentId: replyTo?.id ?? null }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      if (!sticker) setText('');
      setReplyTo(null);
      onAdded();
      await load();
      requestAnimationFrame(() => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }));
    } else {
      setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal mengirim komentar');
    }
  }

  // Di-portal ke body supaya berada di atas navbar (layer Reels punya stacking context sendiri).
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Komentar"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[72dvh] w-full max-w-xl flex-col rounded-t-3xl border border-b-0 border-white/10 bg-[#121212]"
      >
        <div className="relative flex items-center justify-center border-b border-white/10 py-3.5">
          <span className="font-bold">Komentar</span>
          <button onClick={onClose} aria-label="Tutup" className="absolute right-3 grid h-8 w-8 place-items-center rounded-full hover:bg-white/10"><X size={18} /></button>
        </div>

        <div ref={box} className="flex-1 overflow-y-auto overscroll-contain py-1">
          {list === null && <p className="py-10 text-center text-sm text-white/50">Memuat…</p>}
          {list?.length === 0 && <p className="px-6 py-10 text-center text-sm text-white/50">Belum ada komentar. Jadilah yang pertama.</p>}
          {list?.map((c) => <Row key={c.id} c={c} onReply={setReplyTo} />)}
        </div>

        {replyTo && (
          <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-white/65">
            <span>Membalas <b className="text-white">{replyTo.author.name}</b></span>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Batal membalas" className="rounded-full p-1 hover:bg-white/10"><X size={14} /></button>
          </div>
        )}
        <form onSubmit={send} className="flex items-center gap-2.5 border-t border-white/10 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
          <Avatar user={me} size={34} />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            placeholder={me.role === 'guest' ? 'Komentar sebagai Someone…' : 'Tambahkan komentar…'}
            aria-label="Komentar"
            className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2.5 text-[15px] outline-none placeholder:text-white/40"
          />
          <StickerPick disabled={busy} onSend={(file) => void send(undefined, file)} />
          <button disabled={busy || !text.trim()} aria-label="Kirim" className="grid h-10 w-10 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:opacity-30">
            <Send size={17} />
          </button>
        </form>
        {error && <p className="px-4 pb-2 text-sm text-red-400">{error}</p>}
      </div>
    </div>,
    document.body,
  );
}