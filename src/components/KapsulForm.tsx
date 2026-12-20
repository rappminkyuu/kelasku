'use client';
import { ImagePlus, Lock, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadMedia } from '@/lib/media';

const ymd = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10); // tanggal WIB

export function KapsulForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [date, setDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [bounds, setBounds] = useState({ min: '', max: '' });

  useEffect(() => {
    const now = Date.now();
    setBounds({ min: ymd(now + 86_400_000), max: ymd(now + 5 * 365 * 86_400_000) });
  }, []);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!date) { setError('Pilih tanggal kapsul akan dibuka.'); return; }
    if (!text.trim() && !file) { setError('Tulis pesan atau pilih foto dulu.'); return; }
    setBusy(true); setError('');
    try {
      const media = file ? await uploadMedia(file, setProgress) : undefined;
      const res = await fetch('/api/kapsul', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, openDate: date, media }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat kapsul');
      setText(''); setDate(''); setFile(null); router.refresh();
    } catch (e) { setError((e as Error).message); }
    setBusy(false); setProgress(0);
  }

  return (
    <form onSubmit={submit} className="border-b border-white/10 px-4 py-4">
      <p className="font-bold">Buat kapsul waktu</p>
      <p className="mt-0.5 text-xs text-white/45">Isinya terkunci untuk semua orang, termasuk kamu, sampai tanggal buka. Setelah itu seisi kelas bisa membacanya.</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={4} placeholder="Pesan untuk kelas di masa depan…" className="mt-3 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-[15px] outline-none focus:border-white/30" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview && <div className="relative mt-2 overflow-hidden rounded-2xl border border-white/10"><img src={preview} alt="Pratinjau foto" className="max-h-64 w-full object-contain" /><button type="button" onClick={() => { setFile(null); if (input.current) input.current.value = ''; }} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/75" aria-label="Hapus foto"><X size={17} /></button></div>}
      <input ref={input} hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0] ?? null; if (f && !f.type.startsWith('image/')) { setError('Hanya foto yang bisa dimasukkan.'); return; } setFile(f); setError(''); }} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-white/70">Dibuka pada
          <input type="date" value={date} min={bounds.min} max={bounds.max} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-1.5 text-sm outline-none [color-scheme:dark]" />
        </label>
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-ghost !py-2"><ImagePlus size={16} /> Foto</button>
        <button disabled={busy} className="btn btn-primary !py-2"><Lock size={16} /> {busy ? (file && progress < 1 ? `Mengunggah ${Math.round(progress * 100)}%` : 'Mengunci…') : 'Kunci kapsul'}</button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </form>
  );
}
