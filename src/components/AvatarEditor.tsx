'use client';
import { Camera, Trash2 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { shrinkImage } from '@/lib/image';
import { uploadMedia } from '@/lib/media';

/**
 * Membungkus foto profil grup/saluran: tap untuk ganti foto, tombol kecil untuk menghapus.
 * `save(key)` menyimpan nama file hasil unggahan ke server (null = kembali ke ikon bawaan).
 */
export function AvatarEditor({
  children, hasPhoto, save, label,
}: { children: ReactNode; hasPhoto: boolean; save: (key: string | null) => Promise<boolean>; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(file: File | undefined) {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('Pilih file gambar');
    setBusy(true);
    setError('');
    try {
      const small = await shrinkImage(file, 640);
      const up = await uploadMedia(small);
      if (!(await save(up.file))) setError('Gagal menyimpan foto');
    } catch (e) {
      setError((e as Error).message || 'Gagal mengunggah foto');
    }
    setBusy(false);
  }

  async function clear() {
    setBusy(true);
    setError('');
    if (!(await save(null))) setError('Gagal menghapus foto');
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-center">
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <div className="relative">
        <div className={busy ? 'opacity-50' : ''}>{children}</div>
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          aria-label={label}
          title={label}
          className="absolute inset-0 grid place-items-center rounded-full bg-black/40 opacity-0 transition hover:opacity-100 focus-visible:opacity-100 active:opacity-100"
        >
          <Camera size={22} />
        </button>
        <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full border border-black bg-white text-black">
          <Camera size={14} />
        </span>
      </div>
      {hasPhoto && (
        <button type="button" disabled={busy} onClick={clear} className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-red-400 hover:underline">
          <Trash2 size={12} /> Hapus foto
        </button>
      )}
      {busy && <p className="mt-1 text-[12px] text-white/50">Mengunggah…</p>}
      {error && <p className="mt-1 text-[12px] text-red-400" role="alert">{error}</p>}
    </div>
  );
}
