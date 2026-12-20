'use client';
import { Check, EyeOff, VenetianMask, X } from 'lucide-react';
import { useState } from 'react';

/** Atur Identitas Rahasia: nama kedua yang hanya berlaku di grup ini. Akun aslimu tetap login seperti biasa. */
export function SecretIdentitySheet({
  chatId, alias, onSaved, onClose,
}: { chatId: string; alias: string | null; onSaved: (alias: string | null) => void; onClose: () => void }) {
  const [name, setName] = useState(alias ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(next: string | null) {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/chats/${chatId}/identity`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alias: next }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      const { alias: saved } = (await res.json()) as { alias: string | null };
      onSaved(saved);
      onClose();
      return;
    }
    setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal, coba lagi');
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Identitas Rahasia">
      <button aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-black/70" />
      <form
        onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save(name); }}
        className="rise relative w-full max-w-xl space-y-3 rounded-t-3xl border-t border-white/10 bg-neutral-950 p-5 pb-[max(env(safe-area-inset-bottom),20px)]"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><VenetianMask size={20} /> Identitas Rahasia</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <p className="text-[14px] leading-snug text-white/60">
          Pilih nama kedua untuk grup ini. Kalau mode rahasia menyala, pesanmu tampil dengan nama itu, bukan nama aslimu.
          Kamu tetap login pakai akunmu sendiri dan bisa bergantian antara nama asli dan nama rahasia kapan saja.
        </p>
        <input
          className="input"
          value={name}
          maxLength={24}
          autoFocus
          placeholder="Contoh: Penjaga Kelas"
          aria-label="Nama rahasia"
          onChange={(e) => { setName(e.target.value); setError(''); }}
        />
        <p className="flex items-start gap-1.5 text-[12.5px] text-white/40">
          <EyeOff size={14} className="mt-0.5 shrink-0" />
          Disembunyikan dari anggota lain. Admin sistem masih bisa menelusuri pesan kalau ada penyalahgunaan.
        </p>
        {error && <p role="alert" className="text-sm font-semibold text-red-400">{error}</p>}
        <div className="flex gap-2">
          {alias && (
            <button type="button" disabled={busy} onClick={() => void save(null)} className="btn btn-ghost !text-red-400">
              Hapus
            </button>
          )}
          <button className="btn btn-primary flex-1" disabled={busy || name.trim().length < 2}>
            <Check size={17} /> {alias ? 'Simpan nama' : 'Buat identitas'}
          </button>
        </div>
      </form>
    </div>
  );
}
