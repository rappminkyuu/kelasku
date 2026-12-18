'use client';
import { confirmBox } from '@/lib/dialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { handleOf, timeAgo } from '@/lib/format';
import type { FilmCommentView } from '@/lib/films';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { MoreMenu } from './MoreMenu';
import { RichText } from './RichText';
import { StickerImage, StickerPick } from './Stickers';
import { UserName } from './UserName';

export function FilmComments({ filmId, me, comments }: { filmId: string; me: PublicUser; comments: FilmCommentView[] }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e?: React.FormEvent, sticker?: string) {
    e?.preventDefault();
    if (busy || (!sticker && !text.trim())) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/films/${filmId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sticker ? { sticker } : { text }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      if (!sticker) setText('');
      router.refresh();
    } else {
      setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal mengirim komentar');
    }
  }

  async function remove(id: string) {
    if (!(await confirmBox('Hapus komentar ini?'))) return;
    const res = await fetch(`/api/film-comments/${id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }

  return (
    <section aria-label="Komentar">
      <form id="komentar" onSubmit={submit} className="scroll-mt-20 border-b border-white/10 px-4 py-3">
        <div className="flex gap-3">
          <Avatar user={me} size={40} />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={text ? 3 : 1}
            maxLength={280}
            placeholder="Tulis komentar tentang film ini…"
            aria-label="Komentar"
            className="min-h-[40px] flex-1 resize-none bg-transparent pt-2 text-lg outline-none placeholder:text-white/40"
          />
          {me.role !== 'guest' && <StickerPick disabled={busy} onSend={(file) => void submit(undefined, file)} />}
          <button className="btn btn-primary self-start !py-2" disabled={busy || !text.trim()}>Kirim</button>
        </div>
        {me.role === 'guest' && <p className="ml-[52px] mt-2 text-xs text-white/50">Kamu masuk sebagai tamu, komentarmu tampil dengan nama Someone.</p>}
        {error && <p className="ml-[52px] mt-2 text-sm text-red-400">{error}</p>}
      </form>

      {comments.length === 0 && <p className="px-6 py-12 text-center text-white/50">Belum ada komentar. Jadilah yang pertama.</p>}
      {comments.map((c) => {
        const href = c.author.id === 'guest' || c.author.id === 'gone' ? null : `/u/${c.author.id}`;
        const avatar = <Avatar user={c.author} size={40} />;
        return (
          <article key={c.id} className="flex gap-3 border-b border-white/10 px-4 py-3">
            {href ? <Link href={href} aria-label={`Profil ${c.author.name}`}>{avatar}</Link> : avatar}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[15px]">
                {href
                  ? <Link href={href} className="min-w-0 max-w-[55%] font-bold hover:underline"><UserName user={c.author} /></Link>
                  : <UserName user={c.author} className="max-w-[55%] font-bold" />}
                <span className="min-w-0 truncate text-white/50">{handleOf(c.author.name)}</span>
                <span className="text-white/50">·</span>
                <span className="shrink-0 text-white/50" suppressHydrationWarning>{timeAgo(c.createdAt)}</span>
                {c.canDelete && <MoreMenu onDelete={() => remove(c.id)} label="Hapus komentar" />}
              </div>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{c.sticker ? <StickerImage file={c.sticker} /> : <RichText text={c.text} />}</p>
            </div>
          </article>
        );
      })}
    </section>
  );
}
