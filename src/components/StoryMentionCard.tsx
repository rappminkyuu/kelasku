'use client';
import { Check, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { MessageView } from '@/lib/social';

type Story = NonNullable<MessageView['story']>;

/** Kartu di DM: "X menyebutmu di ceritanya" + tombol Lihat story / Tambahkan ke story-mu. */
export function StoryMentionCard({ story, mine }: { story: Story; mine: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [err, setErr] = useState('');

  async function add() {
    if (state === 'busy' || state === 'done') return;
    setState('busy');
    setErr('');
    const res = await fetch(`/api/stories/${story.id}/share`, { method: 'POST' }).catch(() => null);
    if (res?.ok || res?.status === 409) return setState('done');
    setErr((await res?.json().catch(() => ({})))?.error ?? 'Gagal menambahkan');
    setState('error');
  }

  const btn = mine ? 'bg-black text-white' : 'bg-white text-black';
  return (
    <div className="mb-1.5 mt-0.5 w-[min(60vw,220px)]">
      <p className="mb-1.5 px-0.5 text-[13px] font-bold">{mine ? 'Kamu menyebut dia di ceritamu' : 'Menyebutmu di ceritanya'}</p>
      {story.media ? (
        <div className="overflow-hidden rounded-2xl bg-black">
          {story.media.type === 'image'
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={mediaUrl(story.media.file)} alt="Story" className="aspect-[9/16] max-h-64 w-full object-cover" />
            : <video src={`${mediaUrl(story.media.file)}#t=0.1`} muted playsInline preload="metadata" className="aspect-[9/16] max-h-64 w-full object-cover" />}
        </div>
      ) : (
        <p className="rounded-2xl bg-black/15 px-3 py-6 text-center text-[13px] opacity-70">Story sudah tidak tersedia</p>
      )}
      {story.media && (
        <div className="mt-2 flex flex-col gap-1.5">
          {story.ownerId && (
            <Link href={`/story/${story.ownerId}`} className={`rounded-full px-3 py-2 text-center text-[13px] font-bold ${btn}`}>Lihat story</Link>
          )}
          {!mine && (
            <button
              onClick={add}
              disabled={state === 'busy' || state === 'done'}
              className="flex items-center justify-center gap-1.5 rounded-full border border-current px-3 py-2 text-[13px] font-bold transition active:scale-95 disabled:opacity-60"
            >
              {state === 'done' ? <><Check size={15} /> Sudah di story-mu</> : <><Plus size={15} /> {state === 'busy' ? 'Menambahkan…' : 'Tambahkan ke story-mu'}</>}
            </button>
          )}
          {state === 'error' && <p className="text-center text-[12px] text-red-500">{err}</p>}
        </div>
      )}
    </div>
  );
}
