'use client';
import { useEffect, useRef, useState } from 'react';
import type { FilmView } from '@/lib/films';
import { CastPicker } from './CastPicker';

// Sama dengan batas di server (lib/films.ts). Jangan impor nilainya dari sana: file itu memuat database.
const MAX_FILM_TITLE = 80;
const MAX_FILM_DESC = 500;

/** Dialog ubah judul dan deskripsi film/foto. Judul foto Galeri boleh kosong. */
export function EditFilmDialog({ film, onClose, onSaved }: { film: FilmView; onClose: () => void; onSaved: () => void }) {
  const gallery = film.kind === 'galeri';
  const [title, setTitle] = useState(film.title);
  const [desc, setDesc] = useState(film.description);
  const [cast, setCast] = useState<string[]>(film.cast.map((u) => u.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!gallery && !title.trim()) return setError('Judul wajib diisi');
    setBusy(true);
    setError('');
    const res = await fetch(`/api/films/${film.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description: desc, ...(gallery ? {} : { cast }) }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      onSaved();
      return;
    }
    setError(data?.error ?? 'Gagal menyimpan. Coba lagi.');
    setBusy(false);
  }

  return (
    <div
      className="fixed inset-0 z-[300] grid place-items-center px-5"
      role="dialog"
      aria-modal="true"
      aria-label={gallery ? 'Edit foto' : 'Edit film'}
      onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); }}
    >
      <button aria-label="Tutup" onClick={() => !busy && onClose()} className="dialog-fade absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <form onSubmit={save} className="dialog-pop relative max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[28px] border border-white/10 bg-[#141517] p-6 shadow-2xl shadow-black/60">
        <p className="text-lg font-bold">{gallery ? 'Edit foto' : 'Edit film'}</p>

        <label className="block">
          <span className="mb-1.5 flex justify-between text-sm font-semibold text-white/60">
            {gallery ? 'Judul (opsional)' : 'Judul film'}
            <span className="font-normal text-white/40">{title.length}/{MAX_FILM_TITLE}</span>
          </span>
          <input ref={first} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_FILM_TITLE} className="input" />
        </label>

        <label className="block">
          <span className="mb-1.5 flex justify-between text-sm font-semibold text-white/60">
            Deskripsi (opsional)
            <span className="font-normal text-white/40">{desc.length}/{MAX_FILM_DESC}</span>
          </span>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={MAX_FILM_DESC} rows={5} className="input resize-none" />
        </label>

        {!gallery && (
          <div>
            <p className="mb-1.5 text-sm font-semibold text-white/60">Pemeran</p>
            <CastPicker value={cast} onChange={setCast} disabled={busy} />
          </div>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" disabled={busy} onClick={onClose} className="btn btn-ghost flex-1">Batal</button>
          <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
      </form>
    </div>
  );
}