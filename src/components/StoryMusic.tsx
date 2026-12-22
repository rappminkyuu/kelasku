'use client';
import { Music2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { PostMusic, Song } from '@/lib/music';

/** Pilih lagu untuk story foto, sekaligus memutar pratinjaunya. */
export function StoryMusic({ value, onChange, disabled }: { value: PostMusic | null; onChange: (m: PostMusic | null) => void; disabled?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [open, setOpen] = useState(false);
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [q, setQ] = useState('');
  const [len, setLen] = useState(0);

  useEffect(() => {
    const a = audio.current;
    if (!a || !value) return;
    a.currentTime = value.start;
    void a.play().catch(() => {});
  }, [value?.id, value?.start]); // eslint-disable-line react-hooks/exhaustive-deps

  function show() {
    setOpen(true);
    fetch('/api/songs').then((r) => r.json()).then((d) => setSongs(d.songs ?? [])).catch(() => setSongs([]));
  }
  function pick(s: Song) {
    onChange({ ...s, start: 0, dur: 15, orig: false, vs: 0, ve: 0 });
    setOpen(false);
  }

  return (
    <div className="mb-2">
      {value ? (
        <div className="space-y-2 rounded-2xl bg-black/60 p-3 backdrop-blur">
          <audio
            ref={audio}
            src={mediaUrl(value.audio)}
            onLoadedMetadata={(e) => { setLen(e.currentTarget.duration); e.currentTarget.currentTime = value.start; }}
            onTimeUpdate={(e) => { const a = e.currentTarget; if (a.currentTime >= value.start + value.dur) a.currentTime = value.start; }}
            onEnded={(e) => { const a = e.currentTarget; a.currentTime = value.start; void a.play().catch(() => {}); }}
          />
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(value.cover)} alt="" className="h-9 w-9 rounded-lg object-cover" />
            <button type="button" onClick={show} disabled={disabled} className="min-w-0 flex-1 truncate text-left text-sm font-bold">{value.title} · {value.artist}</button>
            <button type="button" onClick={() => onChange(null)} disabled={disabled} aria-label="Hapus lagu" className="grid h-8 w-8 place-items-center rounded-full bg-white/10"><X size={15} /></button>
          </div>
          <label className="block text-xs text-white/70">Lagu mulai dari: {Math.round(value.start)} dtk
            <input type="range" min={0} max={Math.max(0, Math.floor(len) - 1)} value={value.start} disabled={disabled} onChange={(e) => onChange({ ...value, start: Number(e.target.value) })} className="w-full" />
          </label>
          <div className="flex gap-2 text-sm">
            {[5, 10, 15, 30].map((d) => (
              <button type="button" key={d} disabled={disabled} onClick={() => onChange({ ...value, dur: d })} className={`rounded-full border px-3 py-1 ${value.dur === d ? 'bg-white text-black' : 'border-white/20'}`}>{d} dtk</button>
            ))}
          </div>
        </div>
      ) : (
        <button type="button" onClick={show} disabled={disabled} className="mx-auto flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-bold"><Music2 size={16} /> Tambah lagu</button>
      )}

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center">
          <button type="button" aria-label="Tutup" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/60" />
          <div className="rise relative flex max-h-[70dvh] w-full max-w-xl flex-col gap-2 rounded-t-3xl border-t border-white/10 bg-neutral-950 p-4">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari lagu atau artis" aria-label="Cari lagu" className="input !rounded-full" />
            <div className="flex-1 overflow-y-auto">
              {songs === null && <p className="py-6 text-center text-sm text-white/50">Memuat…</p>}
              {songs?.length === 0 && <p className="py-6 text-center text-sm text-white/50">Belum ada lagu dari admin.</p>}
              {songs?.filter((s) => `${s.title} ${s.artist}`.toLowerCase().includes(q.toLowerCase())).map((s) => (
                <button type="button" key={s.id} onClick={() => pick(s)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-sm hover:bg-white/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(s.cover)} alt="" className="h-11 w-11 rounded-lg object-cover" />
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold">{s.title}</span><span className="block truncate text-white/50">{s.artist}</span></span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
