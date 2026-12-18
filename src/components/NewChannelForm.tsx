'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChannelAvatar } from './ChannelAvatar';

export function NewChannelForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description: desc }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      router.replace(`/saluran/${data.id}`);
      router.refresh();
    } else {
      setError(data?.error ?? 'Gagal membuat saluran');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 px-4 py-6">
      <div className="flex justify-center"><ChannelAvatar size={84} /></div>
      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-semibold text-white/60">Nama saluran <span className="font-normal text-white/40">{name.length}/50</span></span>
        <input className="input" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Info Tugas RPL 1" autoFocus required />
      </label>
      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-semibold text-white/60">Deskripsi (opsional) <span className="font-normal text-white/40">{desc.length}/300</span></span>
        <textarea className="input resize-none" rows={3} value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} placeholder="Saluran ini untuk apa?" />
      </label>
      <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[13px] leading-relaxed text-white/55">
        Kamu jadi admin pertama. Admin bisa mengirim teks, foto, dan video, serta mengundang pengikut dan admin lain (tanpa batas jumlah).
        Pesan tampil <b className="text-white/80">anonim</b>: tidak ada nama pengirim.
      </p>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy || !name.trim()}>{busy ? 'Membuat…' : 'Buat saluran'}</button>
    </form>
  );
}
