'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { encodeApng } from '@/lib/apng';
import { mediaUrl, uploadMedia } from '@/lib/media';
import type { StickerRow } from '@/lib/stickers';

const SIZE = 512;
type Mode = 'fit' | 'fill';

/** Gambar ke kanvas 512×512 transparan (utuh di dalam kotak, atau memenuhi kotak). */
function draw(canvas: HTMLCanvasElement, bmp: ImageBitmap, mode: Mode) {
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, SIZE, SIZE);
  const k = (mode === 'fit' ? Math.min : Math.max)(SIZE / bmp.width, SIZE / bmp.height);
  const w = bmp.width * k;
  const h = bmp.height * k;
  ctx.drawImage(bmp, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));

/** Mengubah foto dari galeri menjadi stiker: potong persegi 512×512, simpan WebP (PNG kalau tidak didukung). */
export function StickerMaker({ file, onDone, onCancel }: { file: File; onDone: () => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [mode, setMode] = useState<Mode>('fit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let dead = false;
    createImageBitmap(file, { imageOrientation: 'from-image' })
      .then((b) => (dead ? b.close() : setBmp(b)))
      .catch(() => setError('Gambar tidak bisa dibuka'));
    return () => { dead = true; };
  }, [file]);

  useEffect(() => {
    if (bmp && canvas.current) draw(canvas.current, bmp, mode);
  }, [bmp, mode]);

  async function make() {
    const c = canvas.current;
    if (!c || busy) return;
    setBusy(true);
    setError('');
    try {
      let blob = await toBlob(c, 'image/webp', 0.92);
      if (!blob || blob.type !== 'image/webp') blob = await toBlob(c, 'image/png');
      if (!blob) throw new Error('Gagal membuat stiker');
      const ext = blob.type === 'image/webp' ? 'webp' : 'png';
      const up = await uploadMedia(new File([blob], `stiker.${ext}`, { type: blob.type }));
      const res = await fetch('/api/stickers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: up.file }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal menyimpan stiker');
      onDone();
    } catch (e) {
      setError((e as Error).message || 'Gagal membuat stiker');
      setBusy(false);
    }
  }

  const tab = (m: Mode, label: string) => (
    <button type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={`btn flex-1 !py-2 ${mode === m ? 'btn-primary' : 'btn-ghost'}`}>{label}</button>
  );
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Buat stiker">
      <button aria-label="Batal" onClick={onCancel} className="absolute inset-0 bg-black/80" />
      <div className="rise relative w-full max-w-sm rounded-t-3xl border border-white/10 bg-neutral-950 p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Jadikan stiker</h2>
          <button onClick={onCancel} aria-label="Batal" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <div className="mx-auto mt-3 aspect-square w-full max-w-[280px] overflow-hidden rounded-2xl bg-[length:16px_16px] bg-[conic-gradient(#2a2a2a_25%,#1a1a1a_0_50%,#2a2a2a_0_75%,#1a1a1a_0)]">
          <canvas ref={canvas} className="h-full w-full" />
        </div>
        <div className="mt-3 flex gap-2">{tab('fit', 'Utuh')}{tab('fill', 'Penuh')}</div>
        {error && <p className="mt-2 text-center text-sm text-red-400" role="alert">{error}</p>}
        <button onClick={make} disabled={!bmp || busy} className="btn btn-primary mt-3 w-full">
          {busy ? <><Loader2 size={16} className="animate-spin" /> Menyimpan…</> : <><Check size={16} /> Simpan stiker</>}
        </button>
      </div>
    </div>
  );
}

const ANIM_SECONDS = 10;
const MAX_ANIM_BYTES = 8 * 1024 * 1024;
/** Dicoba berurutan sampai hasilnya muat: klip pendek tetap tajam, klip panjang diperkecil. */
const PRESETS = [{ size: 320, fps: 10 }, { size: 240, fps: 8 }, { size: 200, fps: 7 }, { size: 160, fps: 6 }];

/** Total durasi GIF (detik), dari jeda tiap frame. */
async function gifSeconds(file: File) {
  const b = new Uint8Array(await file.arrayBuffer());
  let total = 0;
  for (let i = 0; i + 7 < b.length; i++) {
    if (b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 4 && b[i + 7] === 0) total += (b[i + 4] | (b[i + 5] << 8)) || 10;
  }
  return total / 100;
}

async function saveSticker(file: File) {
  if (file.size > MAX_ANIM_BYTES) throw new Error('Stiker terlalu besar (maks 8 MB). Pakai yang lebih pendek.');
  const up = await uploadMedia(file);
  const res = await fetch('/api/stickers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: up.file }) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal menyimpan stiker');
}

/** Tunggu satu event media; gagal kalau videonya error atau terlalu lama. */
const once = (v: HTMLVideoElement, name: string) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Video tidak bisa dibaca')), 8000);
  v.addEventListener(name, () => { clearTimeout(timer); resolve(); }, { once: true });
});

/** Video pendek / GIF -> stiker bergerak. GIF dipakai apa adanya; video diambil 3 detik jadi APNG. */
function AnimatedMaker({ file, onDone, onCancel }: { file: File; onDone: () => void; onCancel: () => void }) {
  const gif = file.type === 'image/gif';
  const video = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState('');
  const [length, setLength] = useState(0);
  const [start, setStart] = useState(0);
  const [mode, setMode] = useState<Mode>('fill');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => { cancelled.current = true; URL.revokeObjectURL(u); };
  }, [file]);

  async function seek(v: HTMLVideoElement, t: number) {
    if (Math.abs(v.currentTime - t) < 0.001) return;
    const done = once(v, 'seeked');
    v.currentTime = t;
    await done;
  }

  async function make() {
    setError('');
    setProgress(0);
    try {
      if (gif) {
        if ((await gifSeconds(file)) > ANIM_SECONDS + 0.5) throw new Error(`GIF maksimal ${ANIM_SECONDS} detik`);
        await saveSticker(file);
      } else {
        const v = video.current!;
        v.pause();
        if (v.readyState < 2) await once(v, 'loadeddata');
        const c = document.createElement('canvas');
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        let result: File | null = null;
        for (const { size, fps } of PRESETS) {
          c.width = c.height = size;
          const k = (mode === 'fit' ? Math.min : Math.max)(size / v.videoWidth, size / v.videoHeight);
          const w = v.videoWidth * k;
          const h = v.videoHeight * k;
          const total = Math.max(1, Math.floor(Math.min(ANIM_SECONDS, v.duration - start) * fps));
          const frames: Uint8Array[] = [];
          let bytes = 0;
          for (let i = 0; i < total && bytes <= MAX_ANIM_BYTES; i++) {
            if (cancelled.current) return;
            await seek(v, Math.min(start + i / fps, v.duration - 0.01));
            ctx.clearRect(0, 0, size, size);
            ctx.drawImage(v, (size - w) / 2, (size - h) / 2, w, h);
            // Kurangi sedikit variasi warna supaya PNG-nya jauh lebih kecil.
            const img = ctx.getImageData(0, 0, size, size);
            for (let p = 0; p < img.data.length; p++) if (p % 4 !== 3) img.data[p] &= 0xf0;
            ctx.putImageData(img, 0, 0);
            const blob = await toBlob(c, 'image/png');
            if (!blob) throw new Error('Gagal membuat stiker');
            bytes += blob.size;
            frames.push(new Uint8Array(await blob.arrayBuffer()));
            setProgress((i + 1) / total);
          }
          if (bytes > MAX_ANIM_BYTES) continue; // terlalu besar: ulangi dengan ukuran lebih kecil
         result = new File(encodeApng(frames, Math.round(1000 / fps)) as BlobPart[], 'stiker.png', { type: 'image/png' });
          break;
        }
        if (!result) throw new Error('Video ini terlalu berat. Coba potong lebih pendek.');
        await saveSticker(result);
      }
      if (!cancelled.current) onDone();
    } catch (e) {
      setError((e as Error).message || 'Gagal membuat stiker');
      setProgress(null);
    }
  }

  const busy = progress !== null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Buat stiker bergerak">
      <button type="button" aria-label="Batal" onClick={onCancel} className="absolute inset-0 bg-black/80" />
      <div className="rise relative w-full max-w-sm rounded-t-3xl border border-white/10 bg-neutral-950 p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Stiker bergerak</h2>
          <button type="button" onClick={onCancel} aria-label="Batal" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <div className="mx-auto mt-3 aspect-square w-full max-w-[240px] overflow-hidden rounded-2xl bg-neutral-900">
          {gif
            // eslint-disable-next-line @next/next/no-img-element
            ? url && <img src={url} alt="Pratinjau" className="h-full w-full object-contain" />
            : <video
                ref={video}
                src={url || undefined}
                muted
                playsInline
                autoPlay
                preload="auto"
                onLoadedMetadata={(e) => setLength(e.currentTarget.duration || 0)}
                onTimeUpdate={(e) => { const v = e.currentTarget; if (!busy && (v.currentTime >= start + ANIM_SECONDS || v.currentTime < start - 0.1)) v.currentTime = start; }}
                onEnded={(e) => { if (!busy) { e.currentTarget.currentTime = start; void e.currentTarget.play(); } }}
                className={`h-full w-full ${mode === 'fit' ? 'object-contain' : 'object-cover'}`}
              />}
        </div>
        {!gif && (
          <>
            {length > ANIM_SECONDS && (
              <label className="mt-3 block text-[13px] text-white/60">
                Mulai dari detik {start.toFixed(1)} (diambil maks {ANIM_SECONDS} detik)
                <input type="range" min={0} max={length - ANIM_SECONDS} step={0.1} value={start} disabled={busy} onChange={(e) => setStart(Number(e.target.value))} className="w-full" />
              </label>
            )}
            <div className="mt-3 flex gap-2">
              {(['fit', 'fill'] as const).map((m) => (
                <button key={m} type="button" disabled={busy} onClick={() => setMode(m)} aria-pressed={mode === m} className={`btn flex-1 !py-2 ${mode === m ? 'btn-primary' : 'btn-ghost'}`}>{m === 'fit' ? 'Utuh' : 'Penuh'}</button>
              ))}
            </div>
          </>
        )}
        {error && <p className="mt-2 text-center text-sm text-red-400" role="alert">{error}</p>}
        <button type="button" onClick={make} disabled={busy} className="btn btn-primary mt-3 w-full">
          {busy ? <><Loader2 size={16} className="animate-spin" /> Membuat… {gif ? '' : `${Math.round(progress * 100)}%`}</> : <><Check size={16} /> Simpan stiker</>}
        </button>
      </div>
    </div>
  );
}

/** Panel stiker di bawah kolom ketik: koleksi pribadi + tombol + untuk membuat dari galeri. */
export function StickerPanel({ onSend, onClose }: { onSend: (file: string) => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [list, setList] = useState<StickerRow[] | null>(null);
  const [manage, setManage] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/stickers', { cache: 'no-store' }).catch(() => null);
    setList(res?.ok ? ((await res.json()).stickers as StickerRow[]) : []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function remove(s: StickerRow) {
    if (!(await confirmBox('Hapus stiker ini dari koleksimu?'))) return;
    const res = await fetch(`/api/stickers/${s.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) setList((l) => l?.filter((x) => x.id !== s.id) ?? l);
  }

  return (
    <div className="flex h-[270px] shrink-0 flex-col border-t border-white/10 bg-neutral-950">
      <div className="flex items-center justify-between px-4 pt-2">
        <h2 className="text-sm font-bold text-white/70">Stikerku</h2>
        <div className="flex items-center gap-1">
          {!!list?.length && (
            <button type="button" onClick={() => setManage((m) => !m)} className="rounded-full px-3 py-1.5 text-[13px] font-bold hover:bg-white/10">{manage ? 'Selesai' : 'Kelola'}</button>
          )}
          <button type="button" onClick={onClose} aria-label="Tutup panel stiker" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10"><X size={18} /></button>
        </div>
      </div>
      <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      <div className="grid flex-1 grid-cols-4 content-start gap-2 overflow-y-auto px-3 pb-3 pt-2">
        <button type="button" onClick={() => input.current?.click()} aria-label="Buat stiker dari galeri" className="grid aspect-square place-items-center rounded-2xl border border-dashed border-white/25 text-white/70 hover:bg-white/5">
          <span className="flex flex-col items-center gap-1 text-[11px] font-semibold"><Plus size={22} /> Dari galeri</span>
        </button>
        {list === null && <p className="col-span-3 self-center text-sm text-white/40">Memuat…</p>}
        {list?.map((s) => (
          <div key={s.id} className="relative">
            <button type="button" onClick={() => (manage ? remove(s) : onSend(s.file))} className="block aspect-square w-full rounded-2xl p-1 transition active:scale-90 hover:bg-white/5" aria-label={manage ? 'Hapus stiker' : 'Kirim stiker'}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(s.file)} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain" />
            </button>
            {manage && <span className="pointer-events-none absolute right-0 top-0 grid h-6 w-6 place-items-center rounded-full bg-red-500 text-white"><Trash2 size={13} /></span>}
          </div>
        ))}
        {list?.length === 0 && <p className="col-span-3 self-center text-sm leading-snug text-white/45">Belum ada stiker. Tap + untuk membuat dari foto di galeri.</p>}
      </div>
      {file && (file.type === 'image/gif' || file.type.startsWith('video/')) && <AnimatedMaker file={file} onCancel={() => setFile(null)} onDone={() => { setFile(null); void load(); }} />}
      {file && file.type !== 'image/gif' && !file.type.startsWith('video/') && <StickerMaker file={file} onCancel={() => setFile(null)} onDone={() => { setFile(null); void load(); }} />}
    </div>
  );
}
