'use client';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PostMusic, Song } from '@/lib/music';
import { mediaUrl } from '@/lib/media';
import { MusicPlayer } from './MusicPlayer';

export function MusicPicker({ file, preview, value, onChange, onRemove, disabled }: { file: File; preview: string; value: PostMusic | null; onChange: (m: PostMusic | null) => void; onRemove: () => void; disabled?: boolean }) {
  const isVideo = file.type.startsWith('video/');
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [q, setQ] = useState('');
  const [len, setLen] = useState(0); // durasi lagu
  const [vlen, setVlen] = useState(0); // durasi video
  const [custom, setCustom] = useState(false);
  const set = (x: Partial<PostMusic>) => onChange({ ...value!, ...x });
  useEffect(() => {
    if (!isVideo) return;
    const v = document.createElement('video');
    v.onloadedmetadata = () => setVlen(v.duration);
    v.src = preview;
  }, [preview, isVideo]);

  const open = () => fetch('/api/songs').then((r) => r.json()).then((d) => setSongs(d.songs ?? []));
  const range = (label: string, v: number, max: number, fn: (n: number) => void) => (
    <label className="block text-xs text-white/70">{label}: {Math.round(v)} dtk
      <input type="range" min={0} max={Math.floor(max)} value={v} onChange={(e) => fn(Number(e.target.value))} className="w-full" />
    </label>
  );

  if (!value) return (
    <div className="mb-3">
      <button type="button" onClick={open} className="rounded-full border border-white/20 px-4 py-1.5 text-sm font-bold">♪ Tambah lagu</button>
      {songs && (
        <div className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-2xl border border-white/10 p-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari lagu atau artis" className="input w-full" />
          {!songs.length && <p className="p-2 text-sm text-white/50">Belum ada lagu dari admin.</p>}
          {songs.filter((s) => `${s.title} ${s.artist}`.toLowerCase().includes(q.toLowerCase())).map((s) => (
            <button type="button" key={s.id} onClick={() => onChange({ ...s, start: 0, dur: isVideo ? 0 : 30, orig: false, vs: 0, ve: 0 })} className="flex w-full items-center gap-3 p-1 text-left text-sm">
              <img src={mediaUrl(s.cover)} alt="" className="h-10 w-10 rounded-lg object-cover" />
              <span><b>{s.title}</b><br />{s.artist}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="mb-3 space-y-2">
      <audio src={mediaUrl(value.audio)} preload="metadata" onLoadedMetadata={(e) => setLen(e.currentTarget.duration)} />
      <div className="relative">
        <MusicPlayer key={`${value.id}-${value.start}-${value.dur}-${value.vs}-${value.ve}-${value.orig}`} music={value} videoSrc={isVideo ? preview : undefined}>
          <img src={preview} alt="Pratinjau" className="max-h-96 w-full bg-black object-contain" />
        </MusicPlayer>
        <button type="button" onClick={onRemove} disabled={disabled} aria-label="Hapus lampiran" className="absolute right-2 top-5 grid h-8 w-8 place-items-center rounded-full bg-black/70 backdrop-blur hover:bg-black">
          <X size={16} />
        </button>
      </div>
      {range('Lagu mulai dari', value.start, Math.max(0, len - 1), (start) => set({ start }))}
      {!isVideo && (
        <div className="flex flex-wrap gap-2 text-sm">
          {[15, 30, 60].map((d) => <button type="button" key={d} onClick={() => { setCustom(false); set({ dur: d }); }} className={`rounded-full border px-3 py-1 ${!custom && value.dur === d ? 'bg-white text-black' : 'border-white/20'}`}>{d} dtk</button>)}
          <button type="button" onClick={() => setCustom(true)} className={`rounded-full border px-3 py-1 ${custom ? 'bg-white text-black' : 'border-white/20'}`}>Custom</button>
          {custom && <input type="number" min={1} value={value.dur || ''} onChange={(e) => set({ dur: Number(e.target.value) })} placeholder="detik" className="input w-24" />}
        </div>
      )}
      {isVideo && <>
        {range('Video mulai', value.vs, vlen, (vs) => set({ vs: Math.min(vs, (value.ve || vlen) - 1) }))}
        {range('Video selesai', value.ve || vlen, vlen, (ve) => set({ ve: Math.max(ve, value.vs + 1) }))}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={value.orig} onChange={(e) => set({ orig: e.target.checked })} />Suara asli video ikut diputar</label>
      </>}
      <button type="button" onClick={() => onChange(null)} className="text-sm text-red-400">Hapus lagu</button>
    </div>
  );
}
