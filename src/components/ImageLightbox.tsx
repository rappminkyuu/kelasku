'use client';
import { useEffect, useState } from 'react';
import { Check, Download, MoreVertical, Share2, Sticker, Trash2, X } from 'lucide-react';
import { mediaUrl } from '@/lib/media';
import { StickerMaker } from './StickerPanel';

export function ImageLightbox({ file, title = 'Foto', shareUrl, canDelete = false, onDelete, canSticker = true }: { file: string; title?: string; shareUrl: string; canDelete?: boolean; onDelete?: () => Promise<void> | void; canSticker?: boolean }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [stickerFile, setStickerFile] = useState<File | null>(null);
  const src = mediaUrl(file);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setMenu(false); } };
    document.addEventListener('keydown', key); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [open]);
  async function share() {
    try { const url = `${location.origin}${shareUrl}`; if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); setNote('Tautan disalin'); } } catch { /* dibatalkan */ }
  }
  async function save() {
    try { const r = await fetch(src); if (!r.ok) throw new Error(); const blob = await r.blob(); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = file.split('/').pop() || 'foto.jpg'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); setNote('Foto disimpan'); } catch { window.open(src, '_blank'); }
  }
  async function sticker() {
    setBusy(true);
    try {
      const res = await fetch(src); if (!res.ok) throw new Error('Foto tidak bisa dibuka');
      const blob = await res.blob();
      setStickerFile(new File([blob], `foto-stiker.${blob.type === 'image/png' ? 'png' : 'webp'}`, { type: blob.type === 'image/png' ? 'image/png' : 'image/webp' }));
      setMenu(false); setOpen(false);
    } catch { setNote('Foto tidak bisa dijadikan stiker'); }
    setBusy(false);
  }
  async function remove() {
    if (!onDelete) return;
    await onDelete(); setOpen(false); setMenu(false);
  }
  return <>
    <button type="button" onClick={() => setOpen(true)} className="block h-full w-full" aria-label="Perbesar foto">
      {/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt={title} loading="lazy" className="h-full w-full object-contain" />
    </button>
    {stickerFile && <StickerMaker file={stickerFile} onDone={() => { setStickerFile(null); setNote('Stiker tersimpan'); }} onCancel={() => setStickerFile(null)} />}
    {open && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/95 p-3" role="dialog" aria-modal="true" aria-label="Pratinjau foto" onClick={() => {setOpen(false); setMenu(false);}}>
      <button type="button" onClick={() => {setOpen(false);setMenu(false);}} aria-label="Tutup" className="absolute right-4 top-5 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/10"><X size={22}/></button>
      <div className="absolute left-4 top-6 max-w-[65%] truncate text-sm font-semibold">{title}</div>
      <div className="flex max-h-[82dvh] max-w-full items-center justify-center" onClick={e => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt={title} className="max-h-[82dvh] max-w-full object-contain" />
      </div>
      <div className="absolute bottom-7 right-4" onClick={e => e.stopPropagation()}>
        <button type="button" onClick={() => setMenu(v => !v)} aria-label="Menu foto" className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur"><MoreVertical size={23}/></button>
        {menu && <div className="absolute bottom-14 right-0 min-w-52 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 p-1 shadow-2xl">
          <button onClick={() => void share()} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-white/10"><Share2 size={17}/> Bagikan</button>
          {canSticker && <button onClick={() => void sticker()} disabled={busy} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-white/10"><Sticker size={17}/> {busy ? 'Menyimpan…' : 'Jadikan stiker'}</button>}
          <button onClick={() => void save()} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-white/10"><Download size={17}/> Simpan ke galeri</button>
          {canDelete && <button onClick={() => void remove()} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-red-400 hover:bg-white/10"><Trash2 size={17}/> Hapus</button>}
        </div>}
      </div>
      {note && <div className="absolute bottom-7 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-4 py-2 text-xs backdrop-blur">{note} <Check size={13} className="ml-1 inline"/></div>}
    </div>}
  </>;
}
