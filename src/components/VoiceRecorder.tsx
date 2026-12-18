'use client';
import { Mic, Pause, SendHorizonal, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { encodeWave, fmtDur } from '@/lib/voice';

const MIN_MS = 1000; // kurang dari ini dianggap tidak sengaja
const LIVE_BARS = 28;
/** Urutan pilihan: webm (Android/Chrome), mp4 (iPhone/Safari), ogg. Semua ada di daftar format server. */
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const SUPPORTED_BASE = ['audio/webm', 'audio/mp4', 'audio/ogg'];
const EXT: Record<string, string> = { 'audio/webm': 'weba', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };

type Phase = 'starting' | 'recording' | 'paused' | 'error';

/**
 * Perekam pesan suara, menggantikan kolom ketik selama merekam. Tidak ada batas durasi:
 * rekaman dikumpulkan per detik dan baru diunggah (file asli, langsung ke R2) saat dikirim.
 */
export function VoiceRecorder({ onSend, onClose }: { onSend: (file: File, durMs: number, wave?: string) => void; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('starting');
  const [ms, setMs] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const [error, setError] = useState('');

  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const levels = useRef<number[]>([]);
  const phaseRef = useRef<Phase>('starting');
  const acc = useRef(0); // ms dari segmen yang sudah selesai (sebelum jeda)
  const seg = useRef(0); // awal segmen yang sedang berjalan (performance.now)
  const cleanup = useRef<() => void>(() => {});
  const done = useRef(false);

  const setP = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const elapsed = () => acc.current + (phaseRef.current === 'recording' ? performance.now() - seg.current : 0);

  useEffect(() => {
    let dead = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    const stopAll = () => {
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => {});
      stream = null;
      ctx = null;
    };
    cleanup.current = () => {
      dead = true;
      if (rec.current && rec.current.state !== 'inactive') { rec.current.ondataavailable = null; rec.current.onstop = null; try { rec.current.stop(); } catch { /* sudah berhenti */ } }
      stopAll();
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setError('Perekaman suara tidak didukung di perangkat ini.');
        return setP('error');
      }
      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        stream = media;
      } catch {
        if (!dead) { setError('Izin mikrofon ditolak. Aktifkan izin mikrofon untuk KelasKu di pengaturan HP, lalu coba lagi.'); setP('error'); }
        return;
      }
      if (dead) return stopAll();

      const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      let r: MediaRecorder;
      try {
        r = new MediaRecorder(media, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined);
      } catch {
        setError('Perekaman suara tidak didukung di perangkat ini.');
        stopAll();
        return setP('error');
      }
      rec.current = r;
      r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      r.start(1000); // potongan per detik, supaya rekaman panjang tidak menumpuk di satu blob

      // Gelombang: ukur level suara ~10x per detik. Kalau gagal, pesan tetap terkirim tanpa gelombang.
      let sample: (() => number) | null = null;
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const c = new AC();
        ctx = c;
        void c.resume();
        const analyser = c.createAnalyser();
        analyser.fftSize = 256;
        c.createMediaStreamSource(media).connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        sample = () => {
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i] - 128));
          return peak / 128;
        };
      } catch { sample = null; }

      seg.current = performance.now();
      setP('recording');
      let tick = 0;
      timer = setInterval(() => {
        tick++;
        setMs(elapsed());
        const measure = sample;
        if (tick % 2 === 0 && measure && phaseRef.current === 'recording') {
          const level = measure();
          levels.current.push(level);
          setLive((prev) => [...prev.slice(-(LIVE_BARS - 1)), level]);
        }
      }, 100);
    })();

    return () => cleanup.current();
  }, []);

  function togglePause() {
    const r = rec.current;
    if (!r) return;
    if (phaseRef.current === 'recording') {
      acc.current += performance.now() - seg.current;
      r.pause();
      setP('paused');
    } else if (phaseRef.current === 'paused') {
      seg.current = performance.now();
      r.resume();
      setP('recording');
    }
  }

  function send() {
    const r = rec.current;
    if (!r || done.current || elapsed() < MIN_MS) return;
    done.current = true;
    const total = Math.round(elapsed());
    const base = (r.mimeType || TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || 'audio/webm').split(';')[0];
    r.onstop = () => {
      const wave = encodeWave(levels.current);
      const parts = chunks.current;
      cleanup.current();
      if (!SUPPORTED_BASE.includes(base) || !parts.length) {
        setError('Rekaman gagal disimpan. Coba rekam lagi.');
        done.current = false;
        return setP('error');
      }
      onSend(new File(parts, `suara-${Date.now()}.${EXT[base]}`, { type: base }), total, wave);
    };
    r.stop();
  }

  function cancel() {
    done.current = true;
    cleanup.current();
    onClose();
  }

  if (phase === 'error') {
    return (
      <div className="flex shrink-0 items-start gap-3 border-t border-white/10 bg-black/80 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl">
        <Mic size={20} className="mt-0.5 shrink-0 text-red-400" />
        <p className="flex-1 text-[14px] leading-snug text-white/80">{error}</p>
        <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10"><X size={18} /></button>
      </div>
    );
  }

  const tooShort = ms < MIN_MS;
  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-black/80 px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl">
      <button type="button" onClick={cancel} aria-label="Batalkan rekaman" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-red-400 hover:bg-white/10">
        <Trash2 size={21} />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-3 rounded-3xl border border-white/10 bg-white/5 px-3.5 py-2.5">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full bg-red-500 ${phase === 'recording' ? 'animate-pulse' : 'opacity-40'}`} />
        <span className="text-[15px] font-semibold tabular-nums" aria-live="off">{fmtDur(ms)}</span>
        <div className="flex h-6 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden>
          {phase === 'starting'
            ? <span className="text-[12px] text-white/40">Menyiapkan mikrofon…</span>
            : live.map((v, i) => <span key={i} style={{ height: `${Math.max(12, Math.round(Math.sqrt(v) * 100))}%` }} className="w-[3px] shrink-0 rounded-full bg-white/70" />)}
        </div>
      </div>
      <button type="button" onClick={togglePause} disabled={phase === 'starting'} aria-label={phase === 'paused' ? 'Lanjutkan merekam' : 'Jeda rekaman'} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10 disabled:opacity-40">
        {phase === 'paused' ? <Mic size={21} /> : <Pause size={21} />}
      </button>
      <button
        type="button"
        onClick={send}
        disabled={phase === 'starting' || tooShort}
        aria-label="Kirim pesan suara"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:bg-white/15 disabled:text-white/40"
      >
        <SendHorizonal size={19} />
      </button>
    </div>
  );
}
