'use client';
import { AppleEmoji } from './AppleEmoji';
import { Copy, PencilLine, Plus, Reply, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { copyText } from '@/lib/clipboard';

const QUICK = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const MORE = [
  '🔥', '👏', '🎉', '😍', '😭', '😅', '🤣', '😊', '🥰', '😎', '🤔', '😡', '🤝', '💯', '✨', '😴',
  '🙌', '👀', '💀', '🤯', '😘', '🥹', '😇', '🤗', '👌', '✌️', '🤞', '💪', '🙈', '😬', '🥳', '😋',
  '🤩', '😏', '🫶', '💔', '😱', '🤮', '🍿', '⚡',
];

/** Menu tahan-lama pada pesan: reaksi emoji, Balas, Salin. Muncul dari bawah layar seperti WhatsApp. */
export function MessageMenu({
  label, text, mineEmoji, onReact, onReply, onClose, deleted = false, canDeleteAll = false, onDelete, onReplace,
}: {
  /** Ringkasan pesan (satu baris) di atas menu. */
  label: string;
  /** Isi teks untuk tombol Salin; kosong = tombol Salin disembunyikan. */
  text: string;
  mineEmoji: string | null;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onClose: () => void;
  /** Pesan sudah dihapus untuk semua orang: hanya boleh disembunyikan dari tampilanku. */
  deleted?: boolean;
  /** Pesanku sendiri: boleh dihapus untuk semua orang. */
  canDeleteAll?: boolean;
  onDelete: (scope: 'me' | 'all') => void;
  /** Tarik & ganti; tidak diisi kalau pesan ini tidak bisa diganti. */
  onReplace?: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState(false);

  const pick = (e: string) => { onReact(e); onClose(); };
  const chip = (e: string) => (
    <button
      key={e}
      type="button"
      onClick={() => pick(e)}
      aria-label={`Reaksi ${e}`}
      aria-pressed={mineEmoji === e}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[24px] transition active:scale-90 ${mineEmoji === e ? 'bg-white/20 ring-1 ring-white/40' : 'hover:bg-white/10'}`}
    >
      <AppleEmoji text={e} />
    </button>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Opsi pesan">
      <button aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-black/70" />
      <div className="rise relative w-full max-w-xl space-y-2 rounded-t-3xl border-t border-white/10 bg-neutral-950 p-4 pb-[max(env(safe-area-inset-bottom),16px)]">
        <p className="truncate px-1 text-[13px] text-white/45">{label}</p>
        {asking ? (
          <div className="space-y-2">
            <p className="px-1 text-[15px] font-bold">Hapus pesan ini?</p>
            {canDeleteAll && !deleted && (
              <button onClick={() => onDelete('all')} className="btn btn-ghost w-full !justify-start !text-red-400">
                <Trash2 size={18} /> Hapus untuk semua orang
              </button>
            )}
            <button onClick={() => onDelete('me')} className="btn btn-ghost w-full !justify-start !text-red-400">
              <Trash2 size={18} /> Hapus untuk saya
            </button>
            <button onClick={() => setAsking(false)} className="btn btn-ghost w-full !justify-start">Batal</button>
          </div>
        ) : deleted ? (
          <button onClick={() => onDelete('me')} className="btn btn-ghost w-full !justify-start !text-red-400">
            <Trash2 size={18} /> Hapus dari tampilanku
          </button>
        ) : (
        <>
        <div className="flex items-center justify-between rounded-full border border-white/10 bg-white/5 px-1.5 py-1">
          {QUICK.map(chip)}
          <button type="button" onClick={() => setMore((v) => !v)} aria-label="Emoji lainnya" aria-expanded={more} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10 ${more ? 'bg-white/10' : ''}`}>
            <Plus size={20} />
          </button>
        </div>
        {more && (
          <div className="grid max-h-44 grid-cols-8 gap-0.5 overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-white/5 p-1.5">
            {MORE.map((e) => (
              <button key={e} type="button" onClick={() => pick(e)} aria-label={`Reaksi ${e}`} className="grid h-10 place-items-center rounded-xl text-[22px] hover:bg-white/10 active:scale-90">{e}</button>
            ))}
          </div>
        )}
        <button onClick={onReply} className="btn btn-ghost w-full !justify-start"><Reply size={18} /> Balas</button>
        {onReplace && (
          <button onClick={onReplace} className="btn btn-ghost w-full !justify-start"><PencilLine size={18} /> Tarik & ganti</button>
        )}
        {text && (
          <button
            onClick={async () => { if (await copyText(text)) { setCopied(true); setTimeout(onClose, 700); } }}
            className="btn btn-ghost w-full !justify-start"
          >
            <Copy size={18} /> {copied ? 'Tersalin' : 'Salin'}
          </button>
        )}
        <button onClick={() => setAsking(true)} className="btn btn-ghost w-full !justify-start !text-red-400">
          <Trash2 size={18} /> Hapus
        </button>
        </>
        )}
      </div>
    </div>
  );
}