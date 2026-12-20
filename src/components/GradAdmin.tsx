'use client';
import { CalendarPlus, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toInputValue } from '@/lib/gradFormat';

/** Panel admin: atur tanggal kelulusan dan tambah tanggal penting. */
export function GradAdmin({ config }: { config: { title: string; gradAt: number } | null }) {
  const router = useRouter();
  const [title, setTitle] = useState(config?.title ?? 'Kelulusan Kelas');
  const [gradAt, setGradAt] = useState(config ? toInputValue(config.gradAt) : '');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evNote, setEvNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function call(url: string, method: string, body: object, okMsg: string) {
    setBusy(true); setMsg('');
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg(okMsg); router.refresh(); return true; }
    setMsg(data?.error ?? 'Gagal menyimpan');
    return false;
  }

  return (
    <details open={!config} className="border-b border-white/10 px-4 py-3">
      <summary className="cursor-pointer text-sm font-bold text-white/80">Atur hitung mundur (admin)</summary>
      <div className="mt-3 space-y-5">
        <form
          onSubmit={(e) => { e.preventDefault(); void call('/api/kelulusan/config', 'PUT', { title, gradAt }, 'Tanggal kelulusan disimpan'); }}
          className="space-y-2"
        >
          <label className="block text-xs font-bold uppercase tracking-wide text-white/50">Judul</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} className="input" aria-label="Judul hitung mundur" />
          <label className="block text-xs font-bold uppercase tracking-wide text-white/50">Tanggal & jam kelulusan (WIB)</label>
          <input type="datetime-local" value={gradAt} onChange={(e) => setGradAt(e.target.value)} required className="input" aria-label="Tanggal kelulusan" />
          <button className="btn btn-primary" disabled={busy || !gradAt}><Save size={16} /> Simpan tanggal</button>
        </form>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call('/api/kelulusan/dates', 'POST', { title: evTitle, date: evDate, note: evNote }, 'Tanggal penting ditambahkan')) { setEvTitle(''); setEvDate(''); setEvNote(''); }
          }}
          className="space-y-2"
        >
          <label className="block text-xs font-bold uppercase tracking-wide text-white/50">Tambah tanggal penting</label>
          <input value={evTitle} onChange={(e) => setEvTitle(e.target.value)} maxLength={80} placeholder="Contoh: Ujian Akhir, Foto Kelas, Prom Night" className="input" aria-label="Nama acara" />
          <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="input" aria-label="Tanggal acara" />
          <input value={evNote} onChange={(e) => setEvNote(e.target.value)} maxLength={200} placeholder="Catatan (opsional)" className="input" aria-label="Catatan" />
          <button className="btn btn-ghost" disabled={busy || !evTitle.trim() || !evDate}><CalendarPlus size={16} /> Tambah</button>
        </form>
        {msg && <p role="status" className="text-sm text-white/70">{msg}</p>}
      </div>
    </details>
  );
}
