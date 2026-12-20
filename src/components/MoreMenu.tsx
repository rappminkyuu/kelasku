'use client';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

export interface MenuExtra { label: string; icon: ReactNode; onClick: () => void; danger?: boolean }

export function MoreMenu({ onDelete, label, onEdit, editLabel = 'Edit', extra = [] }: { onDelete?: () => void; label: string; onEdit?: () => void; editLabel?: string; extra?: MenuExtra[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative ml-auto shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Opsi"
        aria-expanded={open}
        className="-mr-2 grid h-8 w-8 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="glass-nav absolute right-0 top-9 z-20 w-52 overflow-hidden rounded-2xl">
          {onEdit && (
            <button
              onClick={() => { setOpen(false); onEdit(); }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
            >
              <Pencil size={17} /> {editLabel}
            </button>
          )}
          {extra.map((x) => (
            <button
              key={x.label}
              onClick={() => { setOpen(false); x.onClick(); }}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-bold hover:bg-white/10 ${x.danger ? 'text-red-400' : ''}`}
            >
              {x.icon} {x.label}
            </button>
          ))}
          {onDelete && (
            <button
              onClick={() => { setOpen(false); onDelete(); }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-bold text-red-400 hover:bg-white/10"
            >
              <Trash2 size={17} /> {label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}