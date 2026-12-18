'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ChannelInfo } from '@/lib/channels';
import { ChannelAvatar } from './ChannelAvatar';

/** Tampilan untuk yang belum mengikuti (mis. membuka tautan bagikan). */
export function ChannelPreview({ channel, canFollow }: { channel: ChannelInfo; canFollow: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function follow() {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/channels/${channel.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'follow' }),
    }).catch(() => null);
    if (res?.ok) router.refresh();
    else {
      setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal mengikuti');
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <ChannelAvatar size={96} avatar={channel.avatar} />
      <h2 className="mt-4 text-2xl font-extrabold">{channel.name}</h2>
      <p className="mt-1 text-sm text-white/50">{channel.members} pengikut</p>
      {channel.description && <p className="mt-4 max-w-sm whitespace-pre-wrap break-words text-[15px] text-white/80">{channel.description}</p>}
      {canFollow ? (
        <button onClick={follow} disabled={busy} className="btn btn-primary mt-6 !px-8">{busy ? 'Mengikuti…' : 'Ikuti saluran'}</button>
      ) : (
        <p className="mt-6 max-w-xs text-sm text-white/55">Tamu tidak bisa mengikuti saluran. Masuk sebagai siswa untuk mengikuti.</p>
      )}
      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
