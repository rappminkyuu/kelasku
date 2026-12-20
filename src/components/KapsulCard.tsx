'use client';
import { Lock, LockOpen, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { confirmBox } from '@/lib/dialog';
import { mediaUrl } from '@/lib/media';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

export interface KapsulItem {
  id: string; authorId: string; text: string | null; mediaFile: string | null; mediaW: number | null; mediaH: number | null;
  openAt: number; createdAt: number; open: boolean; author: PublicUser;
}

const fmt = (ts: number) => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

export function KapsulCard({ k, canDelete }: { k: KapsulItem; canDelete: boolean }) {
  const router = useRouter();
  async function remove() {
    if (!(await confirmBox('Hapus kapsul ini? Isinya tidak bisa dikembalikan.'))) return;
    const res = await fetch(`/api/kapsul/${k.id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }
  const days = Math.max(1, Math.ceil((k.openAt - Date.now()) / 86_400_000));
  return (
    <article className="flex gap-3 border-b border-white/10 px-4 py-3">
      <Avatar user={k.author} size={42} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[15px]">
          <span className="truncate font-bold">{k.author.name}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-white/50">{k.open ? <LockOpen size={13} /> : <Lock size={13} />} {k.open ? `dibuka ${fmt(k.openAt)}` : `terbuka ${fmt(k.openAt)}`}</span>
          {canDelete && <button onClick={remove} aria-label="Hapus kapsul" className="-mr-2 ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-red-400"><Trash2 size={16} /></button>}
        </div>
        {k.open ? (
          <>
            {k.text && <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{k.text}</p>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {k.mediaFile && <img src={mediaUrl(k.mediaFile)} alt="Foto kapsul" loading="lazy" style={k.mediaW && k.mediaH ? { aspectRatio: `${k.mediaW} / ${k.mediaH}` } : undefined} className="mt-2 max-h-[70vh] w-full rounded-2xl border border-white/10 object-contain" />}
            <p className="mt-2 text-xs text-white/40">Dikunci pada {fmt(k.createdAt)}</p>
          </>
        ) : (
          <div className="mt-2 flex items-center gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-5 text-sm text-white/60">
            <Lock size={22} className="shrink-0" />
            <p suppressHydrationWarning>Kapsul ini masih terkunci. Terbuka {days} hari lagi.</p>
          </div>
        )}
      </div>
    </article>
  );
}
