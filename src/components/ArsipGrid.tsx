'use client';
import { Download, ExternalLink, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import { fullDate } from '@/lib/format';
import { mediaUrl } from '@/lib/media';

export interface ArsipItem { id: string; file: string; w: number | null; h: number | null; createdAt: number; expiredAt: number; author: string }

async function download(file: string) {
  const src = mediaUrl(file);
  try {
    const r = await fetch(src);
    if (!r.ok) throw new Error();
    const u = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = u; a.download = file.split('/').pop() || 'foto.jpg';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1500);
  } catch { window.open(src, '_blank'); }
}

export function ArsipGrid({ items }: { items: ArsipItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<ArsipItem | null>(null);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open]);

  async function remove(it: ArsipItem) {
    if (!(await confirmBox('Hapus foto ini dari arsip secara permanen? File-nya ikut terhapus dan tidak bisa dikembalikan.'))) return;
    const res = await fetch(`/api/posts/${it.id}`, { method: 'DELETE' });
    if (res.ok) { setOpen(null); router.refresh(); }
  }

  if (!items.length) return <p className="px-6 py-16 text-center text-sm text-white/45">Arsip masih kosong. Foto yang hilang setelah 24 jam akan tersimpan di sini.</p>;
  return (
    <>
      <div className="grid grid-cols-3 gap-0.5 p-0.5">
        {items.map((it) => (
          <button key={it.id} onClick={() => setOpen(it)} aria-label="Buka foto" className="relative aspect-square overflow-hidden bg-white/5">
            <img src={mediaUrl(it.file)} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-[90] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label="Foto arsip" onClick={() => setOpen(null)}>
          <div className="flex items-center gap-3 px-4 py-4" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0 flex-1 text-sm leading-tight">
              <p className="truncate font-bold">{open.author}</p>
              <p className="truncate text-xs text-white/50" suppressHydrationWarning>Diunggah {fullDate(open.createdAt)} · hilang {fullDate(open.expiredAt)}</p>
            </div>
            <button onClick={() => setOpen(null)} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full bg-white/10"><X size={21} /></button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center p-3">
            <img src={mediaUrl(open.file)} alt="" onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full object-contain" />
          </div>
          <div className="flex justify-center gap-2 px-4 py-5" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => void download(open.file)} className="btn btn-primary !py-2"><Download size={17} /> Unduh</button>
            <a href={mediaUrl(open.file)} target="_blank" rel="noreferrer" className="btn btn-ghost !py-2"><ExternalLink size={17} /> Buka asli</a>
            <button onClick={() => void remove(open)} className="btn btn-ghost !py-2 text-red-400"><Trash2 size={17} /> Hapus</button>
          </div>
        </div>
      )}
    </>
  );
}
