'use client';
import { Fragment } from 'react';
import type { Msg } from '@/lib/ww/engine';

export const PHASE: Record<string, string> = { lobby: 'Lobby', intro: '📜 Persiapan', head: '👑 Kepala Desa', night: '🌙 Malam', morning: '🌅 Pagi', day: '☀️ Diskusi', vote: '🗳️ Voting' };
export const CHANNEL: Record<string, string> = { main: '🏘️ Desa', wolf: '🐺 Serigala', hyp: '🌀 Hipnotis', lovers: '💘 Pasangan', dead: '💀 Arwah', pm: '🔒 Pribadi' };
export type ChatMsg = Omit<Msg, 'vis'> & { id?: number };

export const cardUrl = (role: string) => `/werewolf/cards/${role}.webp`;
export const Card = ({ role }: { role: string }) => <div role="img" aria-label={`Kartu ${role}`} className="ww-card" style={{ backgroundImage: `url(${cardUrl(role)})` }} />;
export const TornCard = ({ role, animate }: { role: string; animate?: boolean }) => (
  <div role="img" aria-label="Kartu sobek" className={`ww-torn ${animate ? 'anim' : ''}`}>
    <i className="l" style={{ backgroundImage: `url(${cardUrl(role)})` }} />
    <i className="r" style={{ backgroundImage: `url(${cardUrl(role)})` }} />
  </div>
);

/** *tebal* ala pesan WhatsApp + baris baru, tanpa HTML mentah. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/\*([^*\n]+)\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <Fragment key={i}>{part}</Fragment>))}</>;
}

export function Bubble({ m, mine }: { m: ChatMsg; mine?: boolean }) {
  if (m.kind === 'sys') {
    return (
      <div className={`whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-[13px] leading-relaxed ${m.ch === 'pm' ? 'border-white/25 bg-white/[0.09]' : 'border-white/10 bg-white/[0.04]'}`}>
        <Rich text={m.text} />
      </div>
    );
  }
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${mine ? 'bg-white text-black' : 'bg-white/10'}`}>
        {!mine && <div className="text-xs font-bold text-white/60">{m.name}</div>}
        {m.text}
      </div>
    </div>
  );
}
