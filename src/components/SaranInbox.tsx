'use client';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { confirmBox } from '@/lib/dialog';
import { fullDate } from '@/lib/format';

export interface SaranItem { id: string; text: string; createdAt: number }

/** Kotak masuk saran (khusus admin). */
export function SaranInbox({ items }: { items: SaranItem[] }) {
  const router = useRouter();
  async function remove(id: string) {
    if (!(await confirmBox('Hapus saran ini?'))) return;
    const res = await fetch(`/api/saran/${id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }
  if (!items.length) return <p className="px-6 py-14 text-center text-sm text-white/45">Belum ada saran masuk.</p>;
  return (
    <ul>
      {items.map((s) => (
        <li key={s.id} className="flex gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{s.text}</p>
            <p className="mt-1 text-xs text-white/40" suppressHydrationWarning>{fullDate(s.createdAt)}</p>
          </div>
          <button onClick={() => remove(s.id)} aria-label="Hapus saran" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-red-400"><Trash2 size={17} /></button>
        </li>
      ))}
    </ul>
  );
}
