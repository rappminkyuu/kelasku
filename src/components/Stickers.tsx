'use client';
import { confirmBox } from '@/lib/dialog';
import { Sticker } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { mediaUrl } from '@/lib/media';
import { StickerPanel } from './StickerPanel';

/** Tombol stiker + panel di bawah layar. Ketuk stiker = langsung terkirim. */
export function StickerPick({ onSend, disabled }: { onSend: (file: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} aria-label="Stiker" aria-pressed={open} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10 disabled:opacity-40">
        <Sticker size={21} />
      </button>
      {open && createPortal(
        <div className="fixed inset-x-0 bottom-0 z-[65] mx-auto max-w-xl">
          <StickerPanel onSend={(file) => { setOpen(false); onSend(file); }} onClose={() => setOpen(false)} />
        </div>,
        document.body,
      )}
    </>
  );
}

/** Stiker yang tampil di komentar / saluran. Ketuk untuk menyimpannya ke koleksi (tamu tidak bisa). */
export function StickerImage({ file }: { file: string }) {
  const [note, setNote] = useState('');
  async function save() {
    if (!(await confirmBox('Simpan stiker ini ke stikerku?'))) return;
    const res = await fetch('/api/stickers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file }) }).catch(() => null);
    setNote(res?.ok ? 'Tersimpan di stikerku' : 'Tidak bisa disimpan');
  }
  return (
    <span className="block">
      <button type="button" onClick={(e) => { e.stopPropagation(); void save(); }} aria-label="Stiker, ketuk untuk menyimpan" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mediaUrl(file)} alt="Stiker" draggable={false} className="h-32 w-32 object-contain" />
      </button>
      {note && <span role="status" className="block text-[12px] text-white/50">{note}</span>}
    </span>
  );
}
