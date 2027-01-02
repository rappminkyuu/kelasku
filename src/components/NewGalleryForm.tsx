'use client';
import { AlertCircle, Check, ImagePlus, Loader2, Plus, Type, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadMedia, type Uploaded } from '@/lib/media';

const MAX_FILES = 30;
const MAX_TITLE = 80;
const PARALLEL = 3;

/** Buat gambar kecil (maks 720 px, WebP) dari foto asli, supaya kisi Galeri ringan dan tidak patah-patah. */
async function makeThumb(file: File): Promise<File | null> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * scale));
    c.height = Math.max(1, Math.round(bmp.height * scale));
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.82));
    return blob ? new File([blob], 'thumb.webp', { type: 'image/webp' }) : null;
  } catch { return null; }
}

type State = 'idle' | 'uploading' | 'done' | 'error';
interface Item { id: string; file: File; url: string; title: string; titleOpen: boolean; state: State; progress: number; error?: string }

/** Tambah banyak foto sekaligus ke Galeri. Judul tiap foto opsional (ketuk "Judul" di fotonya). */
export function NewGalleryForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [album, setAlbum] = useState('');
  const urls = useRef<string[]>([]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const patch = (id: string, p: Partial<Item>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...p } : i)));

  function addFiles(list: FileList | null) {
    if (!list) return;
    const imgs = Array.from(list).filter((f) => f.type.startsWith('image/'));
    const room = MAX_FILES - items.length;
    const take = imgs.slice(0, Math.max(0, room));
    setNote(imgs.length > take.length ? `Maksimal ${MAX_FILES} foto sekali unggah.` : imgs.length < list.length ? 'Hanya file foto yang diterima.' : '');
    const add = take.map((file): Item => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { id: crypto.randomUUID(), file, url, title: '', titleOpen: false, state: 'idle', progress: 0 };
    });
    setItems((l) => [...l, ...add]);
    if (input.current) input.current.value = '';
  }

  function removeItem(id: string) {
    setItems((l) => l.filter((i) => i.id !== id));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const todo = items.filter((i) => i.state !== 'done');
    if (!todo.length) return;
    setBusy(true);
    setNote('');

    // 1) unggah file ke R2, beberapa sekaligus
    const uploaded = new Map<string, Uploaded>();
    const thumbs = new Map<string, string>();
    const queue = [...todo];
    async function worker() {
      for (let it = queue.shift(); it; it = queue.shift()) {
        patch(it.id, { state: 'uploading', progress: 0, error: undefined });
        try {
          const up = await uploadMedia(it.file, (f) => patch(it.id, { progress: f }));
          uploaded.set(it.id, up);
          const tf = await makeThumb(it.file);
          if (tf) { try { thumbs.set(it.id, (await uploadMedia(tf)).file); } catch { /* tanpa gambar kecil */ } }
          patch(it.id, { progress: 1 });
        } catch (err) {
          patch(it.id, { state: 'error', error: (err as Error).message });
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL, todo.length) }, worker));

    // 2) simpan kiriman berurutan dari belakang, supaya foto pertama jadi paling atas di Galeri
    let failed = todo.filter((i) => !uploaded.has(i.id)).length;
    for (const it of [...todo].reverse()) {
      const poster = uploaded.get(it.id);
      if (!poster) continue;
      const res = await fetch('/api/films', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: it.title, description: '', poster, thumb: thumbs.get(it.id), kind: 'galeri' }),
      }).catch(() => null);
      if (res?.ok) {
        patch(it.id, { state: 'done' });
        if (album.trim()) {
          const { id } = await res.json();
          await fetch(`/api/galeri/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ album }) }).catch(() => null);
        }
      } else {
        failed++;
        const d = await res?.json().catch(() => ({}));
        patch(it.id, { state: 'error', error: d?.error ?? 'Gagal menyimpan' });
      }
    }

    setBusy(false);
    if (failed === 0) {
      router.replace('/galeri');
      router.refresh();
    } else {
      setNote(`${failed} foto gagal. Foto yang berhasil sudah masuk Galeri, ketuk "Unggah" lagi untuk mengulang sisanya.`);
      setItems((l) => l.filter((i) => i.state !== 'done'));
    }
  }

  const total = items.length;
  const doneCount = items.filter((i) => i.state === 'done' || (i.state === 'uploading' && i.progress >= 1)).length;

  return (
    <form onSubmit={submit} className="px-4 py-5">
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />

      {total === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 py-20 text-white/50 transition hover:border-white/50 hover:text-white"
        >
          <ImagePlus size={36} />
          <span className="text-base font-bold text-white/80">Pilih banyak foto</span>
          <span className="text-sm">Sampai {MAX_FILES} foto sekali unggah</span>
        </button>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-semibold text-white/70">{total} foto dipilih</span>
            <span className="text-white/40">Judul boleh dikosongkan</span>
          </div>
          <input value={album} onChange={(e) => setAlbum(e.target.value)} maxLength={40} disabled={busy} placeholder="Nama acara (opsional, untuk semua foto ini)" aria-label="Nama acara" className="input mb-3" />
          <ul className="grid grid-cols-2 gap-3">
            {items.map((it) => (
              <li key={it.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                <div className="relative aspect-square bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.url} alt="" className="h-full w-full object-cover" />
                  {it.state === 'uploading' && (
                    <div className="absolute inset-0 grid place-items-center bg-black/60">
                      <div className="w-3/4">
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                          <div className="h-full bg-white transition-[width]" style={{ width: `${Math.round(it.progress * 100)}%` }} />
                        </div>
                        <p className="mt-1.5 text-center text-[12px] font-semibold">{Math.round(it.progress * 100)}%</p>
                      </div>
                    </div>
                  )}
                  {it.state === 'done' && <div className="absolute inset-0 grid place-items-center bg-black/60"><Check size={30} /></div>}
                  {it.state === 'error' && (
                    <div className="absolute inset-0 grid place-items-center bg-red-950/80 p-2 text-center">
                      <div><AlertCircle size={22} className="mx-auto mb-1 text-red-300" /><p className="text-[11px] leading-tight text-red-200">{it.error}</p></div>
                    </div>
                  )}
                  {!busy && (
                    <button type="button" onClick={() => removeItem(it.id)} aria-label="Buang foto" className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/70 backdrop-blur hover:bg-black">
                      <X size={14} />
                    </button>
                  )}
                </div>
                <div className="p-2">
                  {it.titleOpen || it.title ? (
                    <input
                      value={it.title}
                      maxLength={MAX_TITLE}
                      disabled={busy}
                      onChange={(e) => patch(it.id, { title: e.target.value })}
                      placeholder="Judul foto"
                      aria-label="Judul foto (opsional)"
                      autoFocus={it.titleOpen && !it.title}
                      className="input !rounded-lg !px-3 !py-1.5 !text-sm"
                    />
                  ) : (
                    <button type="button" disabled={busy} onClick={() => patch(it.id, { titleOpen: true })} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold text-white/50 hover:bg-white/10 hover:text-white">
                      <Type size={14} /> Tambah judul
                    </button>
                  )}
                </div>
              </li>
            ))}
            {total < MAX_FILES && !busy && (
              <li>
                <button type="button" onClick={() => input.current?.click()} className="flex aspect-square h-full w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-white/20 text-white/50 hover:border-white/50 hover:text-white">
                  <Plus size={26} />
                  <span className="text-[13px] font-semibold">Tambah foto</span>
                </button>
              </li>
            )}
          </ul>
        </>
      )}

      {note && <p className="mt-4 text-sm text-red-400">{note}</p>}

      {total > 0 && (
        <div className="sticky bottom-28 z-10 mt-5">
          <button className="btn btn-primary w-full shadow-xl shadow-black/60" disabled={busy}>
            {busy ? (<><Loader2 size={16} className="animate-spin" /> Mengunggah {doneCount}/{total}…</>) : `Unggah ${total} foto`}
          </button>
        </div>
      )}
    </form>
  );
}