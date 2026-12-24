'use client';
import { Ghost } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Sakelar Ghost Mode di "Pengaturan dan privasi". */
export function GhostModeToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/profile/ghost', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setOn((await res.json()).on);
      })
      .catch(() => setError('Gagal memuat Ghost Mode. Tutup lalu buka lagi.'));
  }, []);

  async function toggle() {
    setBusy(true);
    setError('');
    const res = await fetch('/api/profile/ghost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on: !on }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) setOn(!on);
    else setError('Gagal mengubah Ghost Mode. Coba lagi.');
  }

  return (
    <section className="p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-extrabold"><Ghost size={17} /> Ghost Mode</h3>
        <button
          type="button"
          role="switch"
          aria-checked={!!on}
          aria-label="Ghost Mode"
          onClick={toggle}
          disabled={busy || on === null}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${on ? 'bg-green-500' : 'bg-white/20'}`}
        >
          <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
        </button>
      </div>
      <p className="mt-2 text-sm text-white/60">Status online dan terakhir dilihat disembunyikan, dan kamu tidak muncul di daftar penonton story. Kalau kamu memberi reaksi ke story, namamu tetap terlihat.</p>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
    </section>
  );
}
