'use client';
import { Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { BirthdayPerson } from '@/lib/birthday';
import { uploadMedia } from '@/lib/media';

const W = 941;
const H = 1672;
const FONT = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';

/** Letak bagian kosong di tiap poster (piksel pada gambar 941×1672). */
const SPEC = {
  L: { bg: '/birthday/cowo.jpg', circle: { x: 470, y: 371, r: 188 }, pill: { x: 480, y: 620, w: 500 }, age: { x: 436, y: 1161, w: 330 }, ink: '#2b2d5e', sub: '#4d5196' },
  P: { bg: '/birthday/cewe.jpg', circle: { x: 471, y: 370, r: 187 }, pill: { x: 478, y: 628, w: 470 }, age: { x: 450, y: 1152, w: 320 }, ink: '#5f4a99', sub: '#7e69b8' },
} as const;

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });

function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, weight: number, size: number, color: string) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxW && s > 14) { s -= 2; ctx.font = `${weight} ${s}px ${FONT}`; }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Menggambar poster lengkap (foto, handle, tanggal, umur) jadi satu gambar JPEG. */
async function renderPoster(p: BirthdayPerson): Promise<Blob> {
  const s = p.gender === 'L' ? SPEC.L : SPEC.P;
  await document.fonts.load(`800 40px ${FONT}`, `${p.handle}${p.dayLabel}0123456789`).catch(() => {});
  const bg = await loadImg(s.bg);
  const avatar = p.avatar ? await loadImg(`/api/birthdays/avatar?file=${encodeURIComponent(p.avatar)}`).catch(() => null) : null;

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bg, 0, 0, W, H);

  const c = s.circle;
  ctx.save();
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) {
    const k = Math.max((c.r * 2) / avatar.width, (c.r * 2) / avatar.height);
    const w = avatar.width * k, h = avatar.height * k;
    ctx.drawImage(avatar, c.x - w / 2, c.y - h / 2, w, h);
  } else {
    ctx.fillStyle = '#ddd6f3';
    ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    fitText(ctx, p.name.charAt(0).toUpperCase(), c.x, c.y + 6, c.r, 800, 220, s.ink);
  }
  ctx.restore();

  fitText(ctx, p.handle, s.pill.x, s.pill.y - 14, s.pill.w, 800, 46, s.ink);
  fitText(ctx, p.dayLabel, s.pill.x, s.pill.y + 26, s.pill.w, 600, 28, s.sub);
  fitText(ctx, String(p.age), s.age.x, s.age.y, s.age.w, 800, 104, s.ink);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat poster'))), 'image/jpeg', 0.92));
}

/** Popup poster ulang tahun: muncul saat masuk, bisa ditutup, atau diposting ke story. */
export function BirthdayPoster({ canPost }: { canPost: boolean }) {
  const router = useRouter();
  const [date, setDate] = useState('');
  const [queue, setQueue] = useState<BirthdayPerson[]>([]);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    fetch('/api/birthdays')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { date: string; people: BirthdayPerson[] } | null) => {
        if (!alive || !d) return;
        let seen: string[] = [];
        try { seen = JSON.parse(sessionStorage.getItem(`bday:${d.date}`) ?? '[]'); } catch { /* abaikan */ }
        setDate(d.date);
        setQueue(d.people.filter((p) => !seen.includes(p.id)));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const current = queue[0];
  useEffect(() => {
    if (!current) { setBlob(null); setUrl(null); return; }
    let alive = true;
    let made: string | null = null;
    setBlob(null); setUrl(null); setError('');
    renderPoster(current).then((b) => {
      if (!alive) return;
      made = URL.createObjectURL(b);
      setBlob(b); setUrl(made);
    }).catch(() => alive && setError('Poster gagal dimuat'));
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [current]);

  const next = useCallback(() => {
    if (!current) return;
    try {
      const key = `bday:${date}`;
      const seen: string[] = JSON.parse(sessionStorage.getItem(key) ?? '[]');
      sessionStorage.setItem(key, JSON.stringify([...seen, current.id]));
    } catch { /* abaikan */ }
    setQueue((q) => q.slice(1));
  }, [current, date]);

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) next(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, busy, next]);

  async function postStory() {
    if (!blob || !current || busy) return;
    setBusy(true); setError('');
    try {
      const media = await uploadMedia(new File([blob], 'ulang-tahun.jpg', { type: 'image/jpeg' }));
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `Selamat ulang tahun ${current.handle}! 🎂`, media }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal memposting story');
      setBusy(false);
      next();
      router.refresh();
    } catch (e) {
      setError((e as Error).message || 'Gagal memposting story');
      setBusy(false);
    }
  }

  if (!current) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={`Ulang tahun ${current.name}`} className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-black/85 p-4 backdrop-blur-sm">
      <button onClick={() => !busy && next()} aria-label="Tutup poster" className="absolute right-3 top-[max(env(safe-area-inset-top),12px)] grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/25">
        <X size={22} />
      </button>
      {queue.length > 1 && <p className="text-sm text-white/60">{queue.length} orang berulang tahun hari ini</p>}
      <div className="relative flex min-h-0 w-full max-w-sm flex-1 items-center justify-center">
        {url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={url} alt={`Poster ulang tahun ${current.name}, ${current.age} tahun`} className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl" />
          : <p className="text-white/60" role="status">{error || 'Memuat poster…'}</p>}
      </div>
      {error && url && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex w-full max-w-sm gap-2 pb-[max(env(safe-area-inset-bottom),4px)]">
        <button onClick={next} disabled={busy} className="btn btn-ghost flex-1">{queue.length > 1 ? 'Lewati' : 'Tutup'}</button>
        {canPost && (
          <button onClick={postStory} disabled={!blob || busy} className="btn btn-primary flex-[2]">
            <Send size={16} /> {busy ? 'Memposting…' : 'Posting ke Story'}
          </button>
        )}
      </div>
    </div>
  );
}
