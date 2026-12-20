'use client';
import { useState } from 'react';
import { REACTIONS, type ReactionCount } from '@/lib/reactions';

/** Reaksi emoji cepat untuk foto RANDOM PICTURE (satu reaksi per orang; ketuk lagi untuk mencabut). */
export function ReactionBar({ postId, reactions, mine, canReact }: { postId: string; reactions: ReactionCount[]; mine: string | null; canReact: boolean }) {
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(reactions.map((r) => [r.emoji, r.count])));
  const [my, setMy] = useState<string | null>(mine);

  async function react(emoji: string) {
    if (!canReact) return;
    const prevCounts = counts, prevMy = my;
    const next = { ...counts };
    if (my) next[my] = Math.max(0, (next[my] ?? 1) - 1);
    if (my !== emoji) next[emoji] = (next[emoji] ?? 0) + 1;
    setCounts(next);
    setMy(my === emoji ? null : emoji);
    const res = await fetch(`/api/posts/${postId}/react`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emoji }) }).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      setCounts(Object.fromEntries((data.reactions as ReactionCount[]).map((r) => [r.emoji, r.count])));
      setMy(data.mine);
    } else {
      setCounts(prevCounts);
      setMy(prevMy);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Reaksi">
      {REACTIONS.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => react(e)}
          disabled={!canReact}
          aria-pressed={my === e}
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm transition active:scale-90 ${my === e ? 'border-white/60 bg-white/15' : 'border-white/10 bg-white/[0.04] hover:bg-white/10'} disabled:opacity-60`}
        >
          <span>{e}</span>
          {!!counts[e] && <span className="text-[13px] text-white/70">{counts[e]}</span>}
        </button>
      ))}
    </div>
  );
}
