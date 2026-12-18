'use client';
import { ImagePlus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadMedia } from '@/lib/media';
import type { PublicUser } from '@/lib/types';

export function RandomPictureComposer({ me }: { me: PublicUser }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!file || busy) return;
    if (!file.type.startsWith('image/')) { setError('Hanya foto yang bisa diunggah.'); return; }
    setBusy(true); setError('');
    try {
      const media = await uploadMedia(file, setProgress);
      const res = await fetch('/api/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ space: 'random', media }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah foto');
      setFile(null); router.refresh();
    } catch (e) { setError((e as Error).message); }
    setBusy(false); setProgress(0);
  }
  return <form onSubmit={submit} className="border-b border-white/10 px-4 py-4">
    <div className="flex items-start gap-3"><img src="/random-picture-avatar.webp" alt="Secret, someone" width={42} height={42} className="h-[42px] w-[42px] shrink-0 rounded-full object-cover"/><div className="min-w-0 flex-1">
      <p className="font-bold">Bagikan foto secara acak</p><p className="text-xs text-white/45">Khusus foto. Tanpa video dan tanpa teks.</p>
      {preview && <div className="relative mt-3 overflow-hidden rounded-2xl border border-white/10"><img src={preview} alt="Pratinjau foto" className="max-h-80 w-full object-contain"/><button type="button" onClick={() => {setFile(null); if(input.current) input.current.value='';}} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/75" aria-label="Hapus pilihan"><X size={17}/></button></div>}
      <input ref={input} hidden type="file" accept="image/*" onChange={e => {const f=e.target.files?.[0]??null; setFile(f); setError('');}} />
      <div className="mt-3 flex items-center gap-2"><button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-ghost !py-2"><ImagePlus size={17}/> Pilih foto</button><button disabled={!file || busy} className="btn btn-primary !py-2">{busy ? `Mengunggah ${Math.round(progress*100)}%` : 'Bagikan foto'}</button></div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div></div>
  </form>;
}
