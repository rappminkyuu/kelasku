'use client';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { handleOf } from '@/lib/format';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { RichText } from './RichText';
import { StickerPick } from './Stickers';
import { UserName } from './UserName';

export interface ReplyTarget {
  postId: string;
  parentId: string | null;
  author: PublicUser;
  text: string;
}

/** Kirim ini dari tombol balas mana pun untuk membuka jendela balasan. */
export const openReply = (target: ReplyTarget) =>
  window.dispatchEvent(new CustomEvent<ReplyTarget>('kelas:reply-open', { detail: target }));

export function ReplyDialog({ me }: { me: PublicUser }) {
  const router = useRouter();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [target, setTarget] = useState<ReplyTarget | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const open = (e: Event) => {
      setTarget((e as CustomEvent<ReplyTarget>).detail);
      setText('');
      setError('');
    };
    window.addEventListener('kelas:reply-open', open);
    return () => window.removeEventListener('kelas:reply-open', open);
  }, []);

  useEffect(() => {
    if (!target) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setTarget(null); };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [target]);

  if (!target) return null;
  const handle = handleOf(target.author.name);

  async function submit(e?: React.FormEvent, sticker?: string) {
    e?.preventDefault();
    if (busy || !target || (!sticker && !text.trim())) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/posts/${target.postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sticker, parentId: target.parentId }),
    });
    setBusy(false);
    if (res.ok) {
      setTarget(null);
      router.refresh();
    } else {
      setError((await res.json().catch(() => ({}))).error ?? 'Gagal mengirim balasan');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Balas">
      <button className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setTarget(null)} aria-label="Tutup" />
      <form onSubmit={submit} className="glass-nav relative w-full max-w-xl rounded-t-3xl bg-black/80 p-4 pb-6 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <button type="button" onClick={() => setTarget(null)} aria-label="Tutup" className="-ml-1 grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
            <X size={20} />
          </button>
          <button className="btn btn-primary !py-2" disabled={busy || !text.trim()}>{busy ? 'Mengirim…' : 'Balas'}</button>
        </div>

        <div className="flex gap-3">
          <div className="flex flex-col items-center">
            <Avatar user={target.author} size={40} />
            <span className="mt-1 w-0.5 flex-1 rounded bg-white/20" />
          </div>
          <div className="min-w-0 pb-4">
            <p className="flex items-center gap-1 text-[15px]">
              <UserName user={target.author} className="font-bold" />
              <span className="truncate text-white/50">{handle}</span>
            </p>
            <p className="line-clamp-3 whitespace-pre-wrap break-words text-[15px] text-white/80"><RichText text={target.text || '(foto/video)'} /></p>
            <p className="mt-2 text-[15px] text-white/50">Membalas <span className="text-white">{handle}</span></p>
          </div>
        </div>

        <div className="flex gap-3">
          <Avatar user={me} size={40} />
          <textarea
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={280}
            placeholder="Posting balasan Anda"
            aria-label="Isi balasan"
            className="flex-1 resize-none bg-transparent pt-2 text-xl outline-none placeholder:text-white/40"
          />
        </div>
        <div className="mt-1 flex items-center justify-between pl-[52px] text-sm">
          {me.role === 'guest'
            ? <span className="text-white/50">Tampil sebagai Someone</span>
            : <StickerPick disabled={busy} onSend={(file) => void submit(undefined, file)} />}
          <span className="text-white/50">{text.length > 0 && `${text.length}/280`}</span>
        </div>
        {error && <p className="mt-2 pl-[52px] text-sm text-red-400">{error}</p>}
      </form>
    </div>
  );
}
