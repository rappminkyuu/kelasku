'use client';
import { Repeat2 } from 'lucide-react';
import { useState } from 'react';

export function RepostButton({
  kind, id, count, reposted, size = 18, showCount = true, className = '',
}: {
  kind: 'post' | 'comment'; id: string; count: number; reposted: boolean;
  size?: number; showCount?: boolean; className?: string;
}) {
  const [on, setOn] = useState(reposted);
  const [n, setN] = useState(count);

  async function toggle() {
    const next = !on;
    setOn(next);
    setN((c) => c + (next ? 1 : -1));
    const res = await fetch(`/api/${kind === 'post' ? 'posts' : 'comments'}/${id}/repost`, { method: 'POST' });
    if (res.ok) {
      const d = await res.json();
      setOn(d.reposted);
      setN(d.count);
    } else {
      setOn(!next);
      setN((c) => c + (next ? -1 : 1));
    }
  }

  return (
    <button
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? 'Batalkan posting ulang' : 'Posting ulang'}
      title={on ? 'Batalkan posting ulang' : 'Posting ulang'}
      className={`flex items-center gap-1.5 rounded-full p-2 transition active:scale-90 hover:bg-white/10 hover:text-white ${on ? 'text-white' : 'text-white/50'} ${className}`}
    >
      <Repeat2 size={size} strokeWidth={on ? 3 : 2} />
      {showCount && <span className="text-[13px]">{n || ''}</span>}
    </button>
  );
}
