'use client';
import { FileUp } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface Result {
  dryRun: boolean; total: number;
  matched: { id: string; name: string; account: string }[];
  unmatched: string[]; ambiguous: { name: string; candidates: string[] }[]; badLines: string[];
}

/** Tempel tabel data siswa → isi tanggal lahir, tempat lahir, L/P, NIS, NISN semua akun sekaligus. */
export function ImportSiswa() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState('');

  async function run(dryRun: boolean) {
    setBusy(true); setErr('');
    const r = await fetch('/api/admin/users/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, dryRun }),
    });
    const data = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(data.error ?? 'Gagal');
    setRes(data);
    if (!dryRun) { router.refresh(); }
  }

  const problems = res ? res.unmatched.length + res.ambiguous.length + res.badLines.length : 0;
  return (
    <section className="glass space-y-3 rounded-2xl p-4">
      <h2 className="flex items-center gap-2 font-bold"><FileUp size={18} /> Impor data siswa</h2>
      <p className="text-sm text-white/55">
        Tempel tabel (Nama, NIS, L/P, NISN, tempat lahir, tanggal lahir YYYY-MM-DD), satu siswa per baris. Akun dicocokkan lewat nama,
        lalu tanggal lahir dkk terisi otomatis. Siswa tidak bisa mengubahnya sendiri; admin tetap bisa mengedit per akun lewat ikon pensil.
      </p>
      <textarea className="input min-h-40 font-mono text-xs" placeholder={'Abdul Rafi\t471,24\tL\t0097657017\tTembung\t2009-08-08'} value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} />
      {err && <p role="status" className="text-sm text-red-400">{err}</p>}
      <div className="flex gap-2">
        <button className="btn btn-ghost flex-1" disabled={busy || !text.trim()} onClick={() => run(true)}>Periksa dulu</button>
        <button className="btn btn-primary flex-1" disabled={busy || !text.trim() || (res !== null && res.matched.length === 0)} onClick={() => run(false)}>{busy ? 'Memproses…' : 'Simpan semua'}</button>
      </div>
      {res && (
        <div role="status" className="space-y-2 rounded-xl bg-white/5 p-3 text-sm">
          <p className="font-semibold">
            {res.dryRun ? `Pemeriksaan: ${res.matched.length} dari ${res.total} baris cocok dengan akun.` : `Tersimpan: ${res.matched.length} akun diperbarui.`}
          </p>
          {problems > 0 && <p className="text-white/60">{problems} baris perlu dicek:</p>}
          {res.unmatched.map((n) => <p key={n} className="text-red-400">Tidak ada akun untuk “{n}”</p>)}
          {res.ambiguous.map((a) => <p key={a.name} className="text-yellow-300">“{a.name}” cocok dengan lebih dari satu: {a.candidates.join(', ')}</p>)}
          {res.badLines.map((l) => <p key={l} className="text-red-400">Format salah: {l}</p>)}
          {problems > 0 && <p className="text-white/50">Perbaiki nama akun lewat ikon pensil (atau ubah teksnya), lalu jalankan lagi. Baris yang cocok tetap bisa disimpan.</p>}
        </div>
      )}
    </section>
  );
}
