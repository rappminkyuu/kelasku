'use client';
import { Heart, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import { timeAgo } from '@/lib/format';
import type { GradMessage } from '@/lib/kelulusan';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { UserName } from './UserName';

const MAX = 300;

/** Dinding pesan kenangan kelas: siswa menulis kesan dan pesan menjelang lulus. */
export function GradMessages({ me, messages }: { me: PublicUser; messages: GradMessage[] }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true); setError('');
    const res = await fetch('/api/kelulusan/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }).catch(() => null);
    if (res?.ok) { setText(''); router.refresh(); } else setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal mengirim');
    setBusy(false);
  }

  async function remove(m: GradMessage) {
    if (!(await confirmBox('Hapus pesan kenangan ini?'))) return;
    const res = await fetch(`/api/kelulusan/messages/${m.id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }

  return (
    <section aria-label="Pesan kenangan kelas" className="px-4 py-5">
      <h3 className="mb-1 flex items-center gap-2 text-lg font-extrabold"><Heart size={19} /> Pesan kenangan kelas</h3>
      <p className="mb-4 text-sm text-white/55">Tulis kesan, terima kasih, atau cerita favoritmu selama di kelas ini.</p>

      {me.role === 'guest' ? (
        <p className="mb-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/60">Masuk sebagai siswa untuk menulis pesan kenangan.</p>
      ) : (
        <form onSubmit={send} className="mb-5 rounded-2xl border border-white/15 bg-white/[0.04] p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX}
            rows={3}
            placeholder="Tulis pesan kenanganmu untuk kelas…"
            aria-label="Pesan kenangan"
            className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-white/40"
          />
          <div className="flex items-center gap-3 border-t border-white/10 pt-2">
            <span className="text-xs text-white/45">{text.length}/{MAX}</span>
            {error && <span className="text-xs text-red-400">{error}</span>}
            <button className="btn btn-primary ml-auto !py-2" disabled={busy || !text.trim()}>{busy ? 'Mengirim…' : 'Kirim kenangan'}</button>
          </div>
        </form>
      )}

      {messages.length === 0 ? (
        <p className="py-8 text-center text-sm text-white/50">Belum ada pesan. Jadi yang pertama menulis kenangan.</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-2.5">
                <Avatar user={m.author} size={34} />
                <div className="min-w-0 flex-1 leading-tight">
                  <UserName user={m.author} className="text-sm font-bold" badge={14} />
                  <p className="text-xs text-white/45" suppressHydrationWarning>{timeAgo(m.createdAt)}</p>
                </div>
                {m.canDelete && (
                  <button onClick={() => void remove(m)} aria-label="Hapus pesan" className="grid h-8 w-8 place-items-center rounded-full text-white/40 hover:bg-white/10 hover:text-red-400">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <p className="mt-2.5 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
