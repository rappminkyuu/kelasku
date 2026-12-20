'use client';
import { ImagePlus, X, Check, AlertCircle, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadMedia } from '@/lib/media';
import type { PublicUser } from '@/lib/types';

const MAX_FILES = 30;
type Status = 'wait' | 'up' | 'done' | 'fail';
interface Item { id: string; file: File; url: string; status: Status; progress: number; error?: string }

export function RandomPictureComposer({ me }: { me: PublicUser }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<Item[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ephemeral, setEphemeral] = useState(false);
  const [funny, setFunny] = useState(false);
  const [aib, setAib] = useState(false);

  const update = (next: Item[]) => { itemsRef.current = next; setItems(next); };
  const patch = (id: string, p: Partial<Item>) => update(itemsRef.current.map(i => i.id === id ? { ...i, ...p } : i));

  // Bersihkan object URL saat komponen dilepas
  useEffect(() => () => { itemsRef.current.forEach(i => URL.revokeObjectURL(i.url)); }, []);

  // Bisa pilih satu-satu (tambah terus) atau langsung banyak sekaligus
  function addFiles(list: FileList | null) {
    if (!list || !list.length) return;
    setError('');
    const current = itemsRef.current;
    const room = MAX_FILES - current.length;
    const picked = Array.from(list);
    const images = picked.filter(f => f.type.startsWith('image/'));
    const added: Item[] = images.slice(0, Math.max(room, 0)).map(file => ({
      id: crypto.randomUUID(), file, url: URL.createObjectURL(file), status: 'wait', progress: 0,
    }));
    const notes: string[] = [];
    if (images.length < picked.length) notes.push('File selain foto dilewati.');
    if (images.length > added.length) notes.push(`Maksimal ${MAX_FILES} foto sekali kirim.`);
    if (notes.length) setError(notes.join(' '));
    update([...current, ...added]);
    if (input.current) input.current.value = '';
  }

  function remove(id: string) {
    const it = itemsRef.current.find(i => i.id === id);
    if (!it || it.status === 'up') return;
    URL.revokeObjectURL(it.url);
    update(itemsRef.current.filter(i => i.id !== id));
  }

  async function sendOne(it: Item) {
    patch(it.id, { status: 'up', progress: 0, error: undefined });
    try {
      const media = await uploadMedia(it.file, p => patch(it.id, { progress: p }));
      const res = await fetch('/api/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ space: 'random', media, expiresHours: ephemeral ? 24 : undefined, funny, aib }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah foto');
      patch(it.id, { status: 'done', progress: 1 });
    } catch (e) {
      patch(it.id, { status: 'fail', error: (e as Error).message });
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const todo = itemsRef.current.filter(i => i.status === 'wait' || i.status === 'fail');
    if (!todo.length) return;
    setBusy(true); setError('');
    // 3 unggahan berjalan bersamaan supaya cepat tapi tidak berat
    const queue = [...todo];
    const worker = async () => { for (let it = queue.shift(); it; it = queue.shift()) await sendOne(it); };
    await Promise.all([worker(), worker(), worker()]);
    // Foto yang berhasil dibersihkan dari daftar; yang gagal tetap ada untuk dicoba lagi
    const left = itemsRef.current.filter(i => i.status !== 'done');
    itemsRef.current.filter(i => i.status === 'done').forEach(i => URL.revokeObjectURL(i.url));
    update(left);
    if (left.length) setError(`${left.length} foto gagal diunggah. Tekan kirim lagi untuk mencoba ulang.`);
    setBusy(false);
    router.refresh();
  }

  const pending = items.filter(i => i.status !== 'done').length;
  return <form onSubmit={submit} className="border-b border-white/10 px-4 py-4">
    <div className="flex items-start gap-3"><img src="/random-picture-avatar.webp" alt="Secret" width={42} height={42} className="h-[42px] w-[42px] shrink-0 rounded-full object-cover"/><div className="min-w-0 flex-1">
      <p className="font-bold">Bagikan foto secara acak</p><p className="text-xs text-white/45">Khusus foto. Pilih satu-satu atau banyak sekaligus (maks {MAX_FILES}). Tiap foto jadi satu postingan.</p>
      {items.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">
        {items.map(it => <div key={it.id} className="relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-white/5">
          <img src={it.url} alt="Pratinjau foto" className="h-full w-full object-cover"/>
          {it.status === 'up' && <div className="absolute inset-0 grid place-items-center bg-black/55 text-xs font-semibold"><span className="flex items-center gap-1"><Loader2 size={14} className="animate-spin"/>{Math.round(it.progress * 100)}%</span></div>}
          {it.status === 'done' && <div className="absolute inset-0 grid place-items-center bg-black/55"><Check size={22}/></div>}
          {it.status === 'fail' && <div className="absolute inset-0 grid place-items-center bg-black/65 p-1 text-center text-[10px] text-red-400" title={it.error}><span className="flex flex-col items-center"><AlertCircle size={18}/>Gagal</span></div>}
          {it.status !== 'up' && it.status !== 'done' && <button type="button" onClick={() => remove(it.id)} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/75" aria-label="Hapus foto"><X size={14}/></button>}
        </div>)}
      </div>}
      <input ref={input} hidden multiple type="file" accept="image/*" onChange={e => addFiles(e.target.files)} />
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-white/70">
        <input type="checkbox" checked={ephemeral} onChange={e => setEphemeral(e.target.checked)} disabled={busy} className="h-4 w-4 accent-white"/>
        Hilang otomatis setelah 24 jam
      </label>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-white/70">
        <input type="checkbox" checked={funny} onChange={e => setFunny(e.target.checked)} disabled={busy} className="h-4 w-4 accent-white"/>
        Tandai sebagai POTO FUNNY
      </label>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-white/70">
        <input type="checkbox" checked={aib} onChange={e => setAib(e.target.checked)} disabled={busy} className="h-4 w-4 accent-white"/>
        Tandai sebagai POTO AIB
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={busy || items.length >= MAX_FILES} className="btn btn-ghost !py-2"><ImagePlus size={17}/> {items.length ? 'Tambah foto' : 'Pilih foto'}</button>
        <button disabled={!pending || busy} className="btn btn-primary !py-2">{busy ? 'Mengunggah…' : pending > 1 ? `Bagikan ${pending} foto` : 'Bagikan foto'}</button>
        {items.length > 0 && !busy && <button type="button" onClick={() => { items.forEach(i => URL.revokeObjectURL(i.url)); update([]); setError(''); }} className="text-sm text-white/50">Kosongkan</button>}
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div></div>
  </form>;
}
