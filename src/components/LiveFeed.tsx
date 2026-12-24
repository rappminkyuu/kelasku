'use client';
import { ImagePlus, Radio, SendHorizonal, Trash2, Video, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import { uploadMedia } from '@/lib/media';
import type { Media } from '@/lib/types';
import { LiveStage } from './LiveStage';
import { MediaView } from './MediaView';

type LiveEvent = { id: string; title: string; started_at: string; ended_at: string | null };
type Post = { id: string; user_id: string; name: string; text: string; media: Media | null; created_at: string };
type Data = { events: LiveEvent[]; event: LiveEvent | null; posts: Post[] };

const time = (t: string) => new Date(Number(t)).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const date = (t: string) => new Date(Number(t)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const json = (method: string, body: object) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function LiveFeed({ meId, canPost, isAdmin }: { meId: string; canPost: boolean; isAdmin: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [picked, setPicked] = useState<string | null>(null); // null = ikuti acara terbaru
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [stage, setStage] = useState<{ id: string; title: string; host: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const n = ++latest.current;
    try {
      const res = await fetch(`/api/live${picked ? `?event=${picked}` : ''}`, { cache: 'no-store' });
      const next = res.ok ? await res.json() : null;
      if (next && n === latest.current) setData(next); // abaikan jawaban yang terlambat
    } catch { /* offline: coba lagi */ }
  }, [picked]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 4000);
    return () => clearInterval(t);
  }, [load]);

  async function call(url: string, init: RequestInit) {
    const res = await fetch(url, init);
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal, coba lagi');
    await load();
  }
  async function run(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  const event = data?.event ?? null;
  const live = !!event && !event.ended_at;

  const send = () => run(async () => {
    setProgress(0);
    const media = file ? { ...(await uploadMedia(file, setProgress)) } : null;
    await call('/api/live', json('POST', { event: event!.id, text, media }));
    setText(''); setFile(null);
  });
  const start = () => run(async () => {
    await call('/api/live', json('PUT', { title }));
    setTitle(''); setPicked(null);
  });
  async function end() {
    if (await confirmBox('Akhiri siaran acara ini?')) run(() => call('/api/live', json('PUT', { end: true })));
  }
  async function remove(id: string) {
    if (await confirmBox('Hapus dokumentasi ini?')) run(() => call(`/api/live/${id}`, { method: 'DELETE' }));
  }

  if (!data) return <p className="p-8 text-center text-sm text-white/50">Memuat…</p>;

  return (
    <div className="pb-24">
      {data.events.length > 1 && (
        <select aria-label="Pilih acara" value={event?.id} onChange={(e) => setPicked(e.target.value === data.events[0].id ? null : e.target.value)} className="mx-4 mt-3 w-[calc(100%-2rem)] rounded-xl border border-white/10 bg-black px-3 py-2 text-sm">
          {data.events.map((e) => <option key={e.id} value={e.id}>{e.title} ({date(e.started_at)})</option>)}
        </select>
      )}

      {event && (
        <div className="border-b border-white/10 px-4 py-4">
          <p className={`flex items-center gap-2 text-sm font-bold ${live ? 'text-red-400' : 'text-white/50'}`}>
            {live && <span className="h-2.5 w-2.5 rounded-full bg-red-500 motion-safe:animate-pulse" />}
            {live ? `Sedang berlangsung sejak ${time(event.started_at)}` : `Selesai, ${date(event.started_at)}`}
          </p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h2 className="min-w-0 break-words text-2xl font-extrabold">{event.title}</h2>
            {isAdmin && live && <button onClick={end} disabled={busy} className="shrink-0 rounded-full border border-white/20 px-3 py-1.5 text-sm font-bold">Akhiri</button>}
          </div>
        </div>
      )}

      {event && live && (
        <div className="flex gap-2 border-b border-white/10 p-4">
          <button onClick={() => setStage({ id: event.id, title: event.title, host: false })} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 py-3 text-sm font-extrabold"><Radio size={18} /> Tonton live</button>
          {canPost && <button onClick={() => setStage({ id: event.id, title: event.title, host: true })} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-extrabold"><Video size={18} /> Mulai live kamera</button>}
        </div>
      )}
      {stage && <LiveStage eventId={stage.id} title={stage.title} host={stage.host} onClose={() => setStage(null)} />}

      {isAdmin && !live && (
        <div className="flex gap-2 border-b border-white/10 p-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Nama acara, mis. Class Meeting" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2" />
          <button onClick={start} disabled={busy || !title.trim()} className="shrink-0 rounded-xl bg-white px-4 text-sm font-extrabold text-black disabled:opacity-40">Mulai siaran</button>
        </div>
      )}

      {canPost && live && (
        <div className="border-b border-white/10 p-4">
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} placeholder="Lagi ada apa di acara?" className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2" />
          <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
          <div className="mt-2 flex items-center gap-2">
            <button onClick={() => input.current?.click()} disabled={busy} className="flex min-w-0 items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-sm font-bold">
              <ImagePlus size={18} className="shrink-0" /> <span className="truncate">{file ? file.name : 'Foto/video'}</span>
            </button>
            {file && !busy && <button onClick={() => setFile(null)} aria-label="Batalkan file"><X size={18} /></button>}
            <button onClick={send} disabled={busy || (!text.trim() && !file)} className="ml-auto flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-black disabled:opacity-40">
              <SendHorizonal size={16} /> {busy ? (file ? `${Math.round(progress * 100)}%` : 'Mengirim') : 'Kirim'}
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="px-4 pt-3 text-sm text-red-400">{error}</p>}

      {!data.posts.length ? (
        <p className="p-8 text-center text-sm text-white/50">
          {!event ? 'Belum ada acara. Admin bisa memulai siaran.' : live ? 'Belum ada dokumentasi. Jadi yang pertama mengirim.' : 'Tidak ada dokumentasi di acara ini.'}
        </p>
      ) : (
        <ol className="ml-6 mt-4 border-l border-white/15">
          {data.posts.map((p) => (
            <li key={p.id} className="relative pb-6 pl-5 pr-4">
              <span className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-white" />
              <div className="flex items-center gap-2 text-sm">
                <time className="font-extrabold tabular-nums">{time(p.created_at)}</time>
                <span className="min-w-0 flex-1 truncate text-white/60">{p.name}</span>
                {(isAdmin || p.user_id === meId) && canPost && <button onClick={() => remove(p.id)} aria-label="Hapus" className="p-1 text-white/40"><Trash2 size={16} /></button>}
              </div>
              {p.text && <p className="mt-1 whitespace-pre-wrap break-words">{p.text}</p>}
              {p.media && <MediaView media={p.media} className="mt-2 rounded-2xl" />}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
