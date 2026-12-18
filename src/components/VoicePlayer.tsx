'use client';
import { Pause, Play } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { decodeWave, fmtDur } from '@/lib/voice';

/** Hanya satu pesan suara yang diputar pada satu waktu. */
let nowPlaying: HTMLAudioElement | null = null;
const RATES = [1, 1.5, 2];

/** Pemutar pesan suara: putar/jeda, gelombang yang bisa diketuk untuk melompat, kecepatan 1x / 1,5x / 2x. */
export function VoicePlayer({
  url, dur, wave, mine, uploading,
}: {
  url: string;
  /** Durasi tersimpan (ms). File rekaman browser sering tidak membawa durasi sendiri. */
  dur?: number;
  wave?: string;
  mine: boolean;
  /** 0..1 selama masih mengunggah. */
  uploading?: number;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [t, setT] = useState(0); // detik
  const [rate, setRate] = useState(1);
  const [probed, setProbed] = useState(0); // durasi dari elemen audio, cadangan kalau dur kosong
  const length = dur ? dur / 1000 : probed;
  const bars = useMemo(() => decodeWave(wave), [wave]);
  const frac = length ? Math.min(1, t / length) : 0;

  function toggle() {
    const a = ref.current;
    if (!a) return;
    if (a.paused) {
      if (nowPlaying && nowPlaying !== a) nowPlaying.pause();
      nowPlaying = a;
      a.playbackRate = rate;
      void a.play().catch(() => setOn(false));
    } else {
      a.pause();
    }
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const a = ref.current;
    if (!a || !length) return;
    const box = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    a.currentTime = f * length;
    setT(a.currentTime);
  }

  function nextRate() {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(r);
    if (ref.current) ref.current.playbackRate = r;
  }

  const tone = mine
    ? { btn: 'bg-black text-white', on: 'bg-black', off: 'bg-black/25', sub: 'text-black/55', chip: 'bg-black/10 text-black/70' }
    : { btn: 'bg-white text-black', on: 'bg-white', off: 'bg-white/30', sub: 'text-white/55', chip: 'bg-white/15 text-white/80' };

  return (
    <div className="flex items-center gap-2.5">
      <audio
        ref={ref}
        src={url}
        preload="metadata"
        onPlay={() => setOn(true)}
        onPause={() => { setOn(false); if (nowPlaying === ref.current) nowPlaying = null; }}
        onEnded={() => { setOn(false); setT(0); if (ref.current) ref.current.currentTime = 0; if (nowPlaying === ref.current) nowPlaying = null; }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setProbed(d); }}
      />
      <button type="button" onClick={toggle} aria-label={on ? 'Jeda' : 'Putar pesan suara'} className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-90 ${tone.btn}`}>
        {on ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-[1px]" />}
      </button>
      <div className="min-w-0 flex-1">
        <div onClick={seek} className="flex h-7 cursor-pointer items-center gap-[2px]" role="slider" aria-label="Posisi pesan suara" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(t)}>
          {bars.map((v, i) => (
            <span key={i} style={{ height: `${Math.max(14, Math.round(v * 100))}%` }} className={`w-[3px] flex-1 rounded-full ${i / bars.length < frac ? tone.on : tone.off}`} />
          ))}
        </div>
        <div className={`mt-0.5 flex items-center justify-between text-[11px] ${tone.sub}`}>
          <span className="tabular-nums">
            {uploading !== undefined ? `Mengirim ${Math.round(uploading * 100)}%` : fmtDur((on || t > 0 ? t : length) * 1000)}
          </span>
          {uploading === undefined && (
            <button type="button" onClick={nextRate} aria-label="Ganti kecepatan putar" className={`rounded-full px-1.5 py-px text-[10.5px] font-bold ${tone.chip}`}>
              {rate === 1.5 ? '1,5' : rate}x
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
