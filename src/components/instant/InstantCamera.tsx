'use client';
import { Archive, SwitchCamera, Type, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { INSTANT_H, INSTANT_W, MAX_INSTANT_CAPTION } from '@/lib/instantShared';
import { instantShape } from '@/lib/instantShape';

interface FlyingShot {
  id: number;
  url: string;
  from: { left: number; top: number; width: number; height: number };
  to: { left: number; top: number; width: number; height: number };
}

function FlyToArchive({ shot, onDone }: { shot: FlyingShot; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dx = shot.to.left + shot.to.width / 2 - (shot.from.left + shot.from.width / 2);
    const dy = shot.to.top + shot.to.height / 2 - (shot.from.top + shot.from.height / 2);
    const endScale = Math.max(0.1, (shot.to.width * 0.7) / shot.from.width);

    const anim = el.animate(
      [
        { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 24}px) scale(0.45) rotate(8deg)`, opacity: 0.95, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(${endScale}) rotate(14deg)`, opacity: 0.15 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    );
    anim.onfinish = onDone;
    return () => anim.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      style={{
        left: shot.from.left,
        top: shot.from.top,
        width: shot.from.width,
        height: shot.from.height,
        ...instantShape,
      }}
      className="pointer-events-none fixed z-[80] overflow-hidden shadow-2xl"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shot.url} alt="" className="h-full w-full object-cover" />
    </div>
  );
}

/** Kamera instant: sekali jepret langsung terkirim di latar belakang, tetap di kamera. */
export function InstantCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const archiveRef = useRef<HTMLAnchorElement>(null);
  const flyId = useRef(0);

  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [ready, setReady] = useState(false);
  const [camError, setCamError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [caption, setCaption] = useState('');
  const [typing, setTyping] = useState(false);
  const [flying, setFlying] = useState<FlyingShot[]>([]);
  const [archivePop, setArchivePop] = useState(0);
  const [error, setError] = useState('');
  const [duet, setDuet] = useState(false);
  const [first, setFirst] = useState<{ shot: HTMLCanvasElement; facing: 'user' | 'environment' } | null>(null);
  const [count, setCount] = useState(0);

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

  const capture = useCallback(() => {
    const v = video.current;
    if (!v || !v.videoWidth) return null;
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
    return c;
  }, [facing]);

  const send = useCallback(async (c: HTMLCanvasElement) => {
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86));
    if (!blob) return setError('Gagal mengambil foto');

    const snappedCaption = caption;
    setCaption('');
    setTyping(false);

    // Terbangkan hasil jepretan ke ikon arsip.
    const fromRect = frameRef.current?.getBoundingClientRect();
    const toRect = archiveRef.current?.getBoundingClientRect();
    if (fromRect && toRect) {
      const id = ++flyId.current;
      const url = URL.createObjectURL(blob);
      setFlying((prev) => [
        ...prev,
        {
          id,
          url,
          from: { left: fromRect.left, top: fromRect.top, width: fromRect.width, height: fromRect.height },
          to: { left: toRect.left, top: toRect.top, width: toRect.width, height: toRect.height },
        },
      ]);
    }

    // Kirim di latar belakang tanpa menahan kamera.
    const form = new FormData();
    form.append('photo', blob, 'instant.jpg');
    form.append('caption', snappedCaption);
    void fetch('/api/instants', { method: 'POST', body: form })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          setError(data?.error ?? 'Gagal mengirim foto. Coba lagi.');
        }
      })
      .catch(() => setError('Gagal mengirim foto. Periksa koneksi.'));
  }, [caption]);

  const flip = () => { setReady(false); setFacing((f) => (f === 'user' ? 'environment' : 'user')); };

  function snap() {
    const shot = capture();
    if (!shot) return;
    setError('');
    if (!duet) return void send(shot);
    // Duet: HP umumnya tidak bisa membuka dua kamera sekaligus, jadi dijepret bergantian.
    setFirst({ shot, facing });
    flip();
  }

  useEffect(() => {
    if (!first || !ready) return;
    let n = 3;
    setCount(n);
    const t = setInterval(() => {
      n -= 1;
      setCount(n);
      if (n > 0) return;
      clearInterval(t);
      const second = capture();
      if (!second) { setFirst(null); return setError('Gagal mengambil foto kedua'); }
      // Foto kamera belakang jadi utama, kamera depan jadi kotak kecil di kiri atas.
      const [main, inset] = first.facing === 'environment' ? [first.shot, second] : [second, first.shot];
      const out = document.createElement('canvas');
      out.width = out.height = main.width;
      const ctx = out.getContext('2d')!;
      ctx.drawImage(main, 0, 0, out.width, out.height);
      const size = out.width * 0.32, pos = out.width * 0.08;
      ctx.beginPath();
      ctx.roundRect(pos, pos, size, size, size * 0.18);
      ctx.save();
      ctx.clip();
      ctx.drawImage(inset, pos, pos, size, size);
      ctx.restore();
      ctx.lineWidth = out.width * 0.008;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      setFirst(null);
      void send(out);
      flip();
    }, 700);
    return () => { clearInterval(t); setCount(0); };
  }, [first, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black">
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-3 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/" aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X size={24} /></Link>
        <h1 className="text-base font-extrabold">Instant</h1>
        <Link
          ref={archiveRef}
          key={archivePop}
          href="/instant/arsip"
          aria-label="Tempat simpan instant"
          className={`grid h-10 w-10 place-items-center rounded-full hover:bg-white/10 ${archivePop > 0 ? 'pop' : ''}`}
        >
          <Archive size={21} />
        </Link>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col items-center justify-center px-4">
        <div ref={frameRef} className="relative aspect-square w-[min(100%,56dvh)] shrink-0">
          <div className="relative h-full w-full bg-neutral-900" style={instantShape}>
            <video ref={video} playsInline muted autoPlay onLoadedMetadata={() => setReady(true)} className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`} />
            {camError && (
              <div className="absolute inset-0 grid place-content-center gap-3 bg-neutral-900 px-8 text-center text-sm text-white/70">
                <p>{camError}</p>
                <button onClick={() => setAttempt((n) => n + 1)} className="btn btn-ghost mx-auto">Coba lagi</button>
              </div>
            )}
            {!camError && (typing || caption) && (
              <input autoFocus value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={MAX_INSTANT_CAPTION} placeholder="Tambah keterangan…" aria-label="Keterangan foto" className="absolute inset-x-10 bottom-8 rounded-2xl bg-black/55 px-4 py-2 text-center text-[15px] font-bold outline-none backdrop-blur placeholder:text-white/60" />
            )}
          </div>
        </div>

        <div className="mt-8 w-full">
          <div className="mb-3 flex justify-center">
            <button onClick={() => { setDuet((d) => !d); setFirst(null); }} aria-pressed={duet} className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${duet ? 'bg-white text-black' : 'bg-white/10'}`}>
              {first ? `Batalkan duet${count ? ` · ${count}` : ''}` : 'Duet depan + belakang'}
            </button>
          </div>
          {error && <p role="alert" className="mb-3 text-center text-sm text-red-400">{error}</p>}
          <div className="flex items-center justify-center gap-10">
            <button onClick={() => setTyping((t) => !t)} aria-label="Tambah keterangan" aria-pressed={typing} className="grid h-12 w-12 place-items-center rounded-full bg-white/10"><Type size={21} /></button>
            <button onClick={snap} disabled={!ready || !!first} aria-label="Jepret dan kirim" className="grid h-[84px] w-[84px] place-items-center rounded-full border-4 border-white/40 transition active:scale-90 disabled:opacity-40">
              <span className="h-[66px] w-[66px] rounded-full bg-white" />
            </button>
            <button onClick={flip} disabled={!!first} aria-label="Putar kamera" className="grid h-12 w-12 place-items-center rounded-full bg-white/10"><SwitchCamera size={22} /></button>
          </div>
        </div>
      </div>

      <p className="mx-auto mb-[max(env(safe-area-inset-bottom),20px)] mt-3 flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[13px] font-bold"><Users size={15} /> Teman sekelas</p>

      {flying.map((s) => (
        <FlyToArchive
          key={s.id}
          shot={s}
          onDone={() => {
            URL.revokeObjectURL(s.url);
            setFlying((l) => l.filter((x) => x.id !== s.id));
            setArchivePop((n) => n + 1);
          }}
        />
      ))}
    </div>
  );
}
