'use client';
import { Archive, SwitchCamera, Type, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { INSTANT_H, INSTANT_W, MAX_INSTANT_CAPTION } from '@/lib/instantShared';
import { instantShape } from '@/lib/instantShape';

/** Kamera instant: sekali jepret langsung terkirim. Tanpa galeri, tanpa edit. */
export function InstantCamera() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [ready, setReady] = useState(false);
  const [camError, setCamError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [caption, setCaption] = useState('');
  const [typing, setTyping] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    setReady(false);
    setCamError('');
    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) { setCamError('Kamera tidak didukung di perangkat ini.'); return; }
    md.getUserMedia({ video: { facingMode: facing, width: { ideal: 1440 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (stop) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = video.current;
        if (v) { v.srcObject = s; void v.play().catch(() => {}); }
      })
      .catch(() => { if (!stop) setCamError('Kamera tidak bisa dibuka. Izinkan akses kamera, lalu coba lagi.'); });
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing, attempt]);

  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot); }, [shot]);

  const snap = useCallback(async () => {
    const v = video.current;
    if (!v || !v.videoWidth || busy) return;
    setBusy(true);
    setError('');
    // Potong bagian tengah menjadi persegi, sama seperti yang terlihat di pratinjau.
    const ratio = INSTANT_W / INSTANT_H;
    const sw = Math.min(v.videoWidth, v.videoHeight * ratio);
    const sh = sw / ratio;
    const c = document.createElement('canvas');
    c.width = Math.round(Math.min(INSTANT_W, sw));
    c.height = Math.round(c.width / ratio);
    const ctx = c.getContext('2d')!;
    if (facing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); } // kamera depan: seperti di cermin
    ctx.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86));
    if (!blob) { setBusy(false); return setError('Gagal mengambil foto'); }
    setShot(URL.createObjectURL(blob));

    const form = new FormData();
    form.append('photo', blob, 'instant.jpg');
    form.append('caption', caption);
    const res = await fetch('/api/instants', { method: 'POST', body: form }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) { setShot(null); return setError(data?.error ?? 'Gagal mengirim. Coba lagi.'); }
    setSentId(data.id);
  }, [busy, caption, facing]);

  async function undo() {
    if (!sentId) return;
    const res = await fetch(`/api/instants/${sentId}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) return setError('Gagal membatalkan');
    setSentId(null);
    setShot(null);
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black">
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-3 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/" aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X size={24} /></Link>
        <h1 className="text-base font-extrabold">Instant</h1>
        <Link href="/instant/arsip" aria-label="Tempat simpan instant" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><Archive size={21} /></Link>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col items-center justify-center px-4">
        <div className="relative aspect-square w-[min(100%,56dvh)] shrink-0">
          <div className="relative h-full w-full bg-neutral-900" style={instantShape}>
            <video ref={video} playsInline muted autoPlay onLoadedMetadata={() => setReady(true)} className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shot && <img src={shot} alt="Hasil jepretan" className="absolute inset-0 h-full w-full object-cover" />}
            {camError && (
              <div className="absolute inset-0 grid place-content-center gap-3 bg-neutral-900 px-8 text-center text-sm text-white/70">
                <p>{camError}</p>
                <button onClick={() => setAttempt((n) => n + 1)} className="btn btn-ghost mx-auto">Coba lagi</button>
              </div>
            )}
            {!shot && !camError && (typing || caption) && (
              <input autoFocus value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={MAX_INSTANT_CAPTION} placeholder="Tambah keterangan…" aria-label="Keterangan foto" className="absolute inset-x-10 bottom-8 rounded-2xl bg-black/55 px-4 py-2 text-center text-[15px] font-bold outline-none backdrop-blur placeholder:text-white/60" />
            )}
            {shot && caption.trim() && <p className="absolute inset-x-4 bottom-8 mx-auto w-fit max-w-[80%] break-words rounded-2xl bg-black/55 px-3.5 py-1.5 text-center text-[15px] font-bold">{caption.trim()}</p>}
          </div>
        </div>

        <div className="mt-8 w-full">
          {error && <p role="alert" className="mb-3 text-center text-sm text-red-400">{error}</p>}
          {shot ? (
            <div className="space-y-3 text-center">
              <p role="status" className="text-sm font-bold">{sentId ? 'Terkirim ke teman sekelas' : 'Mengirim…'}</p>
              {sentId && (
                <div className="flex justify-center gap-2">
                  <button onClick={undo} className="btn btn-ghost">Batalkan</button>
                  <button onClick={() => { setShot(null); setSentId(null); setCaption(''); setTyping(false); }} className="btn btn-ghost">Jepret lagi</button>
                  <button onClick={() => { router.push('/'); router.refresh(); }} className="btn btn-primary">Selesai</button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center gap-10">
              <button onClick={() => setTyping((t) => !t)} aria-label="Tambah keterangan" aria-pressed={typing} className="grid h-12 w-12 place-items-center rounded-full bg-white/10"><Type size={21} /></button>
              <button onClick={() => void snap()} disabled={!ready || busy} aria-label="Jepret dan kirim" className="grid h-[84px] w-[84px] place-items-center rounded-full border-4 border-white/40 transition active:scale-90 disabled:opacity-40">
                <span className="h-[66px] w-[66px] rounded-full bg-white" />
              </button>
              <button onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label="Putar kamera" className="grid h-12 w-12 place-items-center rounded-full bg-white/10"><SwitchCamera size={22} /></button>
            </div>
          )}
        </div>
      </div>

      <p className="mx-auto mb-[max(env(safe-area-inset-bottom),20px)] mt-3 flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[13px] font-bold"><Users size={15} /> Teman sekelas</p>
    </div>
  );
}
