'use client';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useRef, useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { PostMusic } from '@/lib/music';

let stopOther: (() => void) | null = null;

/** Kartu lagu ala iPhone. `videoSrc` = video yang disinkronkan; tanpa itu, `children` = fotonya. */
export function MusicPlayer({ music: m, videoSrc, children }: { music: PostMusic; videoSrc?: string; children?: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [orig, setOrig] = useState(m.orig);
  const [p, setP] = useState(0);

  const stop = () => { audio.current?.pause(); video.current?.pause(); setOn(false); };
  // Posisi lagu mengikuti video; kalau lagunya sudah habis, video tetap lanjut.
  function sync() {
    const a = audio.current!, v = video.current!;
    if (m.ve && v.currentTime >= m.ve) { v.currentTime = m.vs; stop(); return; }
    if (v.currentTime < m.vs - 0.3) v.currentTime = m.vs;
    const t = m.start + Math.max(0, v.currentTime - m.vs);
    if (a.duration && t >= a.duration) return a.pause();
    if (Math.abs(a.currentTime - t) > 0.4) a.currentTime = t;
    if (!v.paused && a.paused) void a.play().catch(() => {});
    setP((v.currentTime - m.vs) / ((m.ve || v.duration) - m.vs) || 0);
  }
  function tick() {
    if (videoSrc) return;
    const a = audio.current!;
    const end = m.dur ? Math.min(m.start + m.dur, a.duration) : a.duration;
    if (a.currentTime >= end - 0.1) a.currentTime = m.start;
    setP((a.currentTime - m.start) / (end - m.start) || 0);
  }
  function toggle() {
    if (on) return stop();
    stopOther?.(); stopOther = stop;
    const a = audio.current!;
    if (videoSrc) { a.currentTime = m.start + Math.max(0, video.current!.currentTime - m.vs); void a.play().catch(() => {}); void video.current!.play(); }
    else {
      if (a.currentTime < m.start) a.currentTime = m.start;
      void a.play();
    }
    setOn(true);
  }

  return (
    <div className="mt-3 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06]">
      {videoSrc ? (
        <video ref={video} src={`${videoSrc}#t=${m.vs || 0.1}`} muted={!orig} playsInline preload="metadata" onClick={toggle}
          onPlay={sync} onTimeUpdate={sync} onPause={() => { audio.current?.pause(); setOn(false); }} onEnded={stop} className="max-h-[75vh] w-full bg-black object-contain" />
      ) : children}
      <audio ref={audio} src={mediaUrl(m.audio)} preload="metadata" onTimeUpdate={tick} onEnded={() => { if (!videoSrc) { audio.current!.currentTime = m.start; void audio.current!.play(); } }} />
      <div className="flex items-center gap-3 p-3">
        <img src={mediaUrl(m.cover)} alt="" className="h-14 w-14 rounded-xl object-cover shadow-lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{m.title}</p>
          <p className="truncate text-xs text-white/60">{m.artist}</p>
          <div className="mt-2 h-1 rounded-full bg-white/15"><div className="h-full rounded-full bg-white" style={{ width: `${Math.min(1, Math.max(0, p)) * 100}%` }} /></div>
        </div>
        {videoSrc && <button type="button" onClick={() => setOrig(!orig)} aria-label="Suara asli video" className="p-2">{orig ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>}
        <button type="button" onClick={toggle} aria-label={on ? 'Jeda' : 'Putar'} className="grid h-10 w-10 place-items-center rounded-full bg-white text-black">{on ? <Pause size={18} /> : <Play size={18} />}</button>
      </div>
    </div>
  );
}
