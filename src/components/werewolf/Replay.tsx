'use client';
import { useEffect, useState } from 'react';
import type { getGame } from '@/lib/ww/store';
import { Bubble, CHANNEL, PHASE } from './parts';

type Game = NonNullable<Awaited<ReturnType<typeof getGame>>>;

export function Replay({ id }: { id: string }) {
  const [game, setGame] = useState<Game | null>(null);
  const [ch, setCh] = useState('all');
  const [error, setError] = useState('');
  useEffect(() => {
    fetch(`/api/werewolf/replay/${id}`, { cache: 'no-store' }).then(async (r) => (r.ok ? setGame((await r.json()).game) : setError('Riwayat tidak ditemukan')));
  }, [id]);
  if (!game) return <p className="p-6 text-center text-white/50">{error || 'Memuat…'}</p>;

  const channels = ['all', ...new Set(game.log.map((m) => m.ch))];
  let last = '';
  return (
    <div className="space-y-2 p-4">
      <h2 className="text-lg font-extrabold">{game.title}</h2>
      <div className="flex flex-wrap gap-1.5">{game.players.map((p) => <span key={p.uid} className="rounded-full bg-white/10 px-3 py-1 text-xs">{p.win ? '🏆 ' : ''}{p.name} · {p.rl}</span>)}</div>
      <div className="flex gap-2 overflow-x-auto py-1">
        {channels.map((c) => <button key={c} onClick={() => setCh(c)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${ch === c ? 'bg-white text-black' : 'border border-white/15'}`}>{c === 'all' ? 'Semua' : CHANNEL[c]}</button>)}
      </div>
      {game.log.filter((m) => ch === 'all' || m.ch === ch).map((m, i) => {
        const key = `${m.phase}|${m.night}`;
        const divider = key !== last;
        last = key;
        const to = m.ch === 'pm' ? game.players.find((p) => p.uid === m.to)?.name : null;
        return (
          <div key={i} className="space-y-1">
            {divider && <p className="pt-2 text-center text-xs font-bold text-white/40">— {PHASE[m.phase] ?? m.phase}{m.night ? ` · malam ke-${m.night}` : ''} —</p>}
            {to && <p className="text-xs text-white/50">🔒 untuk {to}</p>}
            {ch === 'all' && m.ch !== 'main' && m.ch !== 'pm' && <p className="text-xs text-white/50">{CHANNEL[m.ch]}</p>}
            <Bubble m={m} />
          </div>
        );
      })}
    </div>
  );
}
