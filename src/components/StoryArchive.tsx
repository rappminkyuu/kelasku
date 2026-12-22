'use client';
import { Archive, ArrowLeft, Eye, Heart, Play } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { StoryItem } from '@/lib/stories';
import type { PublicUser } from '@/lib/types';
import { StoryViewer } from './StoryViewer';

const date = (ts: number) => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });

export function StoryArchive({ stories, me }: { stories: StoryItem[]; me: PublicUser }) {
  const [open, setOpen] = useState<number | null>(null);
  // Penampil memutar dari lama ke baru; arsip ditampilkan terbaru dulu.
  const chrono = [...stories].reverse();

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-black/60 px-4 backdrop-blur-xl">
        <Link href="/" aria-label="Kembali" className="-ml-2 grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={20} /></Link>
        <h1 className="flex-1 text-xl font-extrabold">Arsip story</h1>
      </header>

      {stories.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
          <Archive size={30} className="mb-3" />
          <p className="font-semibold text-white/70">Belum ada story</p>
          <p className="mt-1 text-sm">Story yang kamu buat akan tersimpan di sini, termasuk yang kamu hapus sebelum 24 jam.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 p-0.5">
          {stories.map((s, idx) => (
            <button key={s.id} onClick={() => setOpen(stories.length - 1 - idx)} className="relative aspect-[9/16] overflow-hidden bg-white/5" aria-label={`Buka story ${date(s.createdAt)}`}>
              {s.media.type === 'image'
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={mediaUrl(s.media.file)} alt="" loading="lazy" className="h-full w-full object-cover" />
                : <video src={`${mediaUrl(s.media.file)}#t=0.1`} preload="metadata" muted playsInline className="h-full w-full object-cover" />}
              <span className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent p-1.5 text-[11px] font-bold">
                {date(s.createdAt)}
                {s.media.type === 'video' && <Play size={12} fill="currentColor" />}
              </span>
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/70 to-transparent p-1.5 text-[11px] font-bold">
                <span className="flex items-center gap-1"><Eye size={12} /> {s.viewCount}</span>
                <span className="flex items-center gap-1"><Heart size={11} /> {s.likeCount}</span>
                {s.deleted && <span className="ml-auto rounded-full bg-white/25 px-1.5">Dihapus</span>}
                {s.active && <span className="ml-auto rounded-full bg-white px-1.5 text-black">Aktif</span>}
              </span>
            </button>
          ))}
        </div>
      )}

      {open !== null && (
        <StoryViewer stories={chrono} owner={me} me={me} archive startIndex={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
