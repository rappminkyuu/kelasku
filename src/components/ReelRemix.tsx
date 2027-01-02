'use client';
import { SwitchCamera, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaUrl, uploadMedia, uploadVideoThumb } from '@/lib/media';

const W = 720, H = 1280, HALF = H / 2;
const MAX_SECONDS = 90;

interface Props {
  id: string; file: string; handle: string;
  music: { audio: string; start: number; vs?: number; ve?: number; orig?: boolean } | null;
}

/** Remix: video asli di atas, rekaman reaksimu di bawah, jadi satu video baru. */
export function ReelRemix({ id, file, handle, music }: Props) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const original = useRef<HTMLVideoElement>(null);
  const camera = useRef<HTMLVideoElement>(null);
  const song = useRef<HTMLAudioElement>(null);
  const audio = useRef<{ ctx: AudioContext; dest: MediaStreamAudioDestinationNode } | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const discard = useRef(false);

  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [camReady, setCamReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState<{ file: File; url: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = music?.vs ?? 0;

  useEffect(() => {
    let stop = false;
    let s: MediaStream | null = null;
    setCamReady(false);
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: facing }, audio: { echoCancellation: true, noiseSuppression: true } })
      .then((m) => {
        if (stop) return m.getTracks().forEach((t) => t.stop());
        s = stream.current = m;
        const v = camera.current!;
        v.srcObject = m;
        void v.play().catch(() => {});
        setCamReady(true);
      })
      .catch(() => { if (!stop) setError('Izinkan kamera dan mikrofon untuk membuat remix.'); });
    return () => { stop = true; s?.getTracks().forEach((t) => t.stop()); };
  }, [facing]);

  // Gambar dua video ke satu kanvas; kanvas ini yang dilihat dan direkam.
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const ctx = canvas.current?.getContext('2d');
      const a = original.current, b = camera.current;
      if (!ctx || !a || !b) return;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      if (a.videoWidth) { // video asli utuh
        const k = Math.min(W / a.videoWidth, HALF / a.videoHeight);
        ctx.drawImage(a, (W - a.videoWidth * k) / 2, (HALF - a.videoHeight * k) / 2, a.videoWidth * k, a.videoHeight * k);
      }
      if (b.videoWidth) { // kamera memenuhi setengah bawah
        const k = Math.max(W / b.videoWidth, HALF / b.videoHeight);
        const sw = W / k, sh = HALF / k;
        ctx.save();
        if (facing === 'user') { ctx.translate(W, 0); ctx.scale(-1, 1); }
        ctx.drawImage(b, (b.videoWidth - sw) / 2, (b.videoHeight - sh) / 2, sw, sh, 0, HALF, W, HALF);
        ctx.restore();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [facing]);

  const stopRec = useCallback(() => {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    original.current?.pause();
    song.current?.pause();
  }, []);

  useEffect(() => {
    const hide = () => { if (document.hidden) stopRec(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      discard.current = true;
      stopRec();
      void audio.current?.ctx.close();
      audio.current = null;
    };
  }, [stopRec]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  async function startRec() {
    const v = original.current!, mic = stream.current;
    if (!mic || !canvas.current) return;
    setError('');
    if (typeof MediaRecorder === 'undefined' || !canvas.current.captureStream) return setError('Perangkat ini belum mendukung perekaman.');
    if (!audio.current) {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      for (const el of [!music || music.orig ? v : null, music ? song.current : null]) {
        if (!el) continue;
        const node = ctx.createMediaElementSource(el);
        node.connect(dest);
        node.connect(ctx.destination);
      }
      audio.current = { ctx, dest };
    }
    await audio.current.ctx.resume();
    const mix = new MediaStream([...canvas.current.captureStream(30).getVideoTracks(), ...audio.current.dest.stream.getAudioTracks()]);
    const mimeType = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!mimeType) return setError('Perangkat ini belum mendukung perekaman video.');
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(mix, { mimeType, videoBitsPerSecond: 3_000_000 });
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      micSource.disconnect();
      if (discard.current) return;
      const type = mimeType.split(';')[0];
      const out = new File(chunks, type === 'video/mp4' ? 'remix.mp4' : 'remix.webm', { type });
      setRecording(false);
      setResult({ file: out, url: URL.createObjectURL(out) });
    };
    const micSource = audio.current.ctx.createMediaStreamSource(mic);
    micSource.connect(audio.current.dest);
    discard.current = false;
    recorder.current = rec;
    v.currentTime = start;
    v.muted = !!music && !music.orig;
    if (song.current && music) song.current.currentTime = music.start;
    try {
      await v.play();
      await song.current?.play();
    } catch {
      micSource.disconnect();
      return setError('Video asli belum bisa diputar. Coba lagi.');
    }
    rec.start(1000);
    setRecording(true);
  }

  function onTime() {
    const v = original.current!;
    if (!recording) return;
    if (v.currentTime - start >= MAX_SECONDS || (music?.ve && v.currentTime >= music.ve)) stopRec();
  }

  async function post() {
    if (!result || busy) return;
    setBusy(true);
    setError('');
    try {
      const media = await uploadMedia(result.file);
      await uploadVideoThumb(result.file, media.file);
      const text = `Remix bareng ${handle}${caption.trim() ? ` · ${caption.trim()}` : ''}`;
      const res = await fetch('/api/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, media: { ...media, w: W, h: H } }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Gagal memposting');
      router.replace(`/reels?v=${data.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const hidden = 'pointer-events-none absolute h-px w-px opacity-0';
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center bg-black px-4 pb-[max(env(safe-area-inset-bottom),18px)] pt-[max(env(safe-area-inset-top),10px)]">
      <div className="flex w-full max-w-xl items-center justify-between">
        <Link href={`/reels?v=${id}`} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X size={24} /></Link>
        <h1 className="font-extrabold">Remix {handle}</h1>
        <button onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} disabled={recording || !!result} aria-label="Putar kamera" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 disabled:opacity-30"><SwitchCamera size={20} /></button>
      </div>

      <div className="flex min-h-0 w-full flex-1 items-center justify-center py-3">
        <canvas ref={canvas} width={W} height={H} className={`max-h-full max-w-full rounded-2xl ${result ? 'hidden' : ''}`} />
        {result && <video src={result.url} controls playsInline className="max-h-full max-w-full rounded-2xl" />}
      </div>
      <video ref={original} src={mediaUrl(file)} playsInline preload="auto" onLoadedMetadata={(e) => { e.currentTarget.currentTime = start || 0.1; }} onTimeUpdate={onTime} onEnded={stopRec} className={hidden} />
      <video ref={camera} playsInline muted className={hidden} />
      {music && <audio ref={song} src={mediaUrl(music.audio)} preload="auto" />}

      {error && <p role="alert" className="mb-2 text-center text-sm text-red-400">{error}</p>}
      {result ? (
        <div className="w-full max-w-xl space-y-2">
          <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} placeholder="Tulis keterangan…" aria-label="Keterangan" className="input" />
          <div className="flex gap-2">
            <button onClick={() => setResult(null)} disabled={busy} className="btn btn-ghost flex-1">Ulangi</button>
            <button onClick={() => void post()} disabled={busy} className="btn btn-primary flex-1">{busy ? 'Mengunggah…' : 'Posting ke Reels'}</button>
          </div>
        </div>
      ) : (
        <div className="text-center">
          <button onClick={recording ? stopRec : () => void startRec()} disabled={!camReady} aria-label={recording ? 'Selesai merekam' : 'Mulai merekam'} className="mx-auto grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white/40 disabled:opacity-40">
            <span className={recording ? 'h-7 w-7 rounded-md bg-red-500' : 'h-[58px] w-[58px] rounded-full bg-red-500'} />
          </button>
          <p className="mt-2 text-[12px] text-white/50">{recording ? 'Merekam… ketuk untuk selesai' : 'Pakai headset supaya suaranya tidak dobel'}</p>
        </div>
      )}
    </div>
  );
}
