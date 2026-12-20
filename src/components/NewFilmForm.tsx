'use client';
import { ImagePlus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadMedia } from '@/lib/media';
import { CastPicker } from './CastPicker';

const MAX_TITLE = 80;
const MAX_DESC = 500;

export function NewFilmForm({ kind = 'film' }: { kind?: 'film' | 'galeri' }) {
  const gallery = kind === 'galeri';
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [cast, setCast] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const poster = await uploadMedia(file, setProgress);
      const res = await fetch('/api/films', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description: desc, poster, kind, cast: gallery ? [] : cast }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Gagal menyimpan');
      router.replace(`/${kind}/${data.id}`);
      router.refresh();
      return;
    } catch (err) {
      setError((err as Error).message);
    }
    setProgress(null);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-5 px-4 py-5">
      <div>
        <p className="mb-2 text-sm font-semibold text-white/60">{gallery ? 'Foto' : 'Poster film'}</p>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {preview ? (
          <div className="relative mx-auto aspect-[2/3] w-56 overflow-hidden rounded-2xl border border-white/10 bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Pratinjau poster" className="h-full w-full object-cover" />
            {(!gallery || title.trim()) && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent px-3 pb-3 pt-14">
                <p className="film-title text-[26px]">{title.trim() || 'Judul film'}</p>
              </div>
            )}
            <button type="button" disabled={busy} onClick={() => { setFile(null); if (input.current) input.current.value = ''; }} aria-label="Ganti poster" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/70 backdrop-blur hover:bg-black">
              <X size={16} />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="mx-auto flex aspect-[2/3] w-56 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 text-white/50 transition hover:border-white/50 hover:text-white">
            <ImagePlus size={32} />
            <span className="text-sm font-semibold">{gallery ? 'Pilih foto' : 'Pilih foto poster'}</span>
          </button>
        )}
      </div>

      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-semibold text-white/60">{gallery ? 'Judul foto (opsional)' : 'Judul film'} <span className="font-normal text-white/40">{title.length}/{MAX_TITLE}</span></span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={MAX_TITLE}
          placeholder={gallery ? 'Contoh: Praktik di Lab 4' : 'Contoh: Bayangan di Lab Komputer'}
          className="input film-title !text-2xl"
          required={!gallery}
        />
      </label>

      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-semibold text-white/60">Deskripsi (opsional) <span className="font-normal text-white/40">{desc.length}/{MAX_DESC}</span></span>
        <textarea
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          maxLength={MAX_DESC}
          rows={4}
          placeholder={gallery ? 'Cerita di balik fotonya…' : 'Sinopsis singkat, pemeran, atau cerita di balik filmnya…'}
          className="input resize-none"
        />
      </label>

      {!gallery && (
        <div>
          <p className="mb-2 text-sm font-semibold text-white/60">Pemeran (opsional) <span className="font-normal text-white/40">{cast.length ? `${cast.length} dipilih` : ''}</span></p>
          <CastPicker value={cast} onChange={setCast} disabled={busy} />
        </div>
      )}

      {progress !== null && (
        <div aria-label="Progres unggahan">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full bg-white transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="mt-1 text-[12px] text-white/50">Mengunggah {Math.round(progress * 100)}%</p>
        </div>
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy || !file || (!gallery && !title.trim())}>{busy ? 'Menyimpan…' : gallery ? 'Tambah foto' : 'Tambah film'}</button>
    </form>
  );
}