'use client';
import { Gift, ImagePlus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import type { EventDef } from '@/lib/events';
import { uploadMedia } from '@/lib/media';
import type { Media } from '@/lib/types';
import { MediaView } from './MediaView';

type Post = { id: string; userId: string; name: string; caption: string; media: Media };

export function EventGallery({ event, open, status, meId, role, claimed, posts }: {
  event: EventDef; open: boolean; status: 'open' | 'upcoming' | 'ended'; meId: string; role: string; claimed: boolean; posts: Post[];
}) {
  const router = useRouter();
  const [caption, setCaption] = useState(`${event.hashtag} `);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const posted = posts.some((p) => p.userId === meId);
  const url = `/api/event/${event.id}`;

  async function run(action: () => Promise<Response>) {
    setBusy(true); setError('');
    try {
      const res = await action();
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal, coba lagi');
      router.refresh();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const send = () => run(async () => {
    const media = { ...(await uploadMedia(file!)) };
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caption, media }) });
    if (res.ok) setFile(null);
    return res;
  });
  const claim = () => run(() => fetch(url, { method: 'PUT' }));

  return (
    <>
      <section className="border-b border-white/10 p-4 text-center">
        <div className="relative mx-auto h-28 w-28">
          <div className="absolute inset-[13%] rounded-full bg-white/10" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={event.frame} alt="Hadiah bingkai profil" className="relative h-full w-full" />
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={event.cover} alt="Hadiah dekorasi sampul" className="mt-2 w-full" />
        <p className="mt-2 text-xs font-bold text-white/50">
          Periode: {event.period} · {status === 'open' ? 'Sedang berlangsung' : status === 'upcoming' ? 'Belum dimulai' : 'Sudah selesai'}
        </p>
        <p className="mt-1 text-sm text-white/60">{event.desc}</p>
        {role !== 'guest' && (
          <button onClick={claim} disabled={busy || claimed || !posted} className="mt-3 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-extrabold disabled:opacity-40">
            <Gift size={18} /> {claimed ? 'Sudah diklaim' : posted ? 'Klaim hadiah' : 'Posting foto dulu'}
          </button>
        )}
        {claimed && <a href="/profile" className="mt-2 block text-sm font-bold underline">Pasang dari Inventory di Profil</a>}
      </section>

      {role !== 'guest' && open && (
        <section className="space-y-2 border-b border-white/10 p-4">
          <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/25 py-4 text-sm font-bold">
            <ImagePlus size={20} className="shrink-0" /> <span className="max-w-[70%] truncate">{file ? file.name : 'Pilih foto tema Natal'}</span>
            <input type="file" accept="image/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
          </label>
          <input aria-label="Keterangan" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2" />
          <button onClick={send} disabled={busy || !file} className="w-full rounded-xl bg-white py-2.5 text-sm font-extrabold text-black disabled:opacity-40">{busy ? 'Memproses…' : 'Posting'}</button>
        </section>
      )}
      {error && <p role="alert" className="px-4 pt-3 text-sm text-red-400">{error}</p>}

      <h2 className="px-4 pt-4 font-extrabold">Galeri ({posts.length})</h2>
      <div className="grid grid-cols-2 gap-2 p-2">
        {posts.map((p) => (
          <figure key={p.id} className="min-w-0">
            <MediaView media={p.media} className="rounded-xl" />
            <figcaption className="flex gap-1 px-1 pt-1 text-xs">
              <span className="min-w-0 flex-1 break-words"><b>{p.name}</b> {p.caption}</span>
              {(p.userId === meId || role === 'admin') && role !== 'guest' && (
                <button aria-label="Hapus" onClick={async () => { if (await confirmBox('Hapus foto ini?')) run(() => fetch(`${url}?post=${p.id}`, { method: 'DELETE' })); }} className="self-start text-white/40"><Trash2 size={14} /></button>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
