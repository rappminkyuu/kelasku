'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { StickerPick } from './Stickers';

/** Kolom balas untuk postingan utama (balasan ke komentar lewat ReplyDialog). */
export function CommentForm({ postId, me, replyTo }: { postId: string; me: PublicUser; replyTo: string }) {
  const router = useRouter();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const focus = () => {
      ref.current?.focus();
      ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    window.addEventListener('kelas:reply', focus);
    return () => window.removeEventListener('kelas:reply', focus);
  }, []);

  async function submit(e?: React.FormEvent, sticker?: string) {
    e?.preventDefault();
    if (busy || (!sticker && !text.trim())) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sticker ? { sticker } : { text }),
    });
    setBusy(false);
    if (res.ok) {
      if (!sticker) setText('');
      setFocused(false);
      router.refresh();
    } else {
      setError((await res.json().catch(() => ({}))).error ?? 'Gagal mengirim balasan');
    }
  }

  const open = focused || text.length > 0;

  return (
    <form id="reply" onSubmit={submit} className="scroll-mt-20 border-b border-white/10 px-4 py-3">
      {open && <p className="mb-2 ml-[52px] text-[15px] text-white/50">Membalas <span className="text-white">{replyTo}</span></p>}
      <div className="flex gap-3">
        <Avatar user={me} size={40} />
        <textarea
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          rows={open ? 3 : 1}
          maxLength={280}
          placeholder="Posting balasan Anda"
          aria-label="Balasan"
          className="min-h-[40px] flex-1 resize-none bg-transparent pt-2 text-xl outline-none placeholder:text-white/40"
        />
        {me.role !== 'guest' && <StickerPick disabled={busy} onSend={(file) => void submit(undefined, file)} />}
        <button className="btn btn-primary self-start !py-2" disabled={busy || !text.trim()}>Balas</button>
      </div>
      {me.role === 'guest' && <p className="ml-[52px] mt-2 text-xs text-white/50">Kamu masuk sebagai tamu, balasanmu tampil dengan nama Someone.</p>}
      {error && <p className="ml-[52px] mt-2 text-sm text-red-400">{error}</p>}
    </form>
  );
}
