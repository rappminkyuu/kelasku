'use client';
import { Check } from 'lucide-react';
import { useState } from 'react';
import type { PollView } from '@/lib/queries';

function left(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60000));
  if (m < 60) return `${m} menit lagi`;
  const h = Math.ceil(m / 60);
  return h < 48 ? `${h} jam lagi` : `${Math.ceil(h / 24)} hari lagi`;
}

export function PollCard({ postId, poll: initial, canVote }: { postId: string; poll: PollView; canVote: boolean }) {
  const [poll, setPoll] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const showResults = poll.myVote !== null || poll.ended || !canVote;

  async function vote(optionId: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/posts/${postId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ optionId }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) setPoll(data.poll);
    else setError(data?.error ?? 'Gagal memberi suara');
    setBusy(false);
  }

  return (
    <div className="mt-3 space-y-2">
      {poll.options.map((o) => {
        if (!showResults) {
          return (
            <button
              key={o.id}
              onClick={() => vote(o.id)}
              disabled={busy}
              className="w-full rounded-full border border-white/25 px-4 py-2 text-left text-[15px] font-semibold transition hover:bg-white/10 active:scale-[0.99] disabled:opacity-60"
            >
              {o.label}
            </button>
          );
        }
        const pct = poll.total ? Math.round((o.votes / poll.total) * 100) : 0;
        const mine = poll.myVote === o.id;
        return (
          <div key={o.id} className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
            <div className={`absolute inset-y-0 left-0 ${mine ? 'bg-white/30' : 'bg-white/15'}`} style={{ width: `${pct}%` }} />
            <div className="relative flex items-center gap-2 px-3 py-2 text-[15px]">
              <span className={`min-w-0 flex-1 truncate ${mine ? 'font-bold' : ''}`}>{o.label}</span>
              {mine && <Check size={16} />}
              <span className="font-semibold">{pct}%</span>
            </div>
          </div>
        );
      })}
      <p className="text-[13px] text-white/50" suppressHydrationWarning>
        {poll.total} suara · {poll.ended ? 'Polling berakhir' : left(poll.endsAt - Date.now())}
        {!canVote && !poll.ended && ' · Tamu tidak bisa memilih'}
      </p>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
