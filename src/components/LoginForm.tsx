'use client';
import { ArrowLeft, ChevronRight, Eye, GraduationCap, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { UserName } from './UserName';

type Mode = 'student' | 'admin';

export function LoginForm({ next = '/' }: { next?: string }) {
  const router = useRouter();
  const [users, setUsers] = useState<PublicUser[] | null>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [picked, setPicked] = useState<PublicUser | null>(null);
  const [pin, setPin] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/users').then((r) => r.json()).then(setUsers).catch(() => setUsers([]));
  }, []);

  async function login(body: object) {
    setBusy(true);
    setError('');
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      router.replace(next);
      router.refresh();
    } else {
      setError((await res.json().catch(() => ({}))).error ?? 'Gagal masuk');
      setPin('');
      setBusy(false);
    }
  }

  function back() {
    setError('');
    setPin('');
    if (picked) setPicked(null);
    else { setMode(null); setQ(''); }
  }

  const list = (users ?? []).filter((u) => u.role === mode && u.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <main className="crisp mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="XII RPL1" className="h-12 w-auto" />
        <span className="text-lg font-bold tracking-tight">KelasKu</span>
      </div>

      <div className="mb-10 mt-12">
        <h1 className="text-[2.5rem] font-extrabold leading-[1.08] tracking-tight">
          Semua kabar kelas, di satu timeline.
        </h1>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-white/60">
          Bagikan tulisan, foto, dan video bareng teman sekelas.
        </p>
      </div>

      {mode && (
        <button onClick={back} className="mb-4 flex w-fit items-center gap-2 rounded-full py-1 pr-3 text-sm font-semibold text-white/60 hover:text-white">
          <ArrowLeft size={16} /> Kembali
        </button>
      )}

      {!mode && (
        <section aria-labelledby="who">
          <h2 id="who" className="mb-3 text-sm font-semibold text-white/60">Masuk sebagai</h2>
          <div className="glass divide-y divide-white/10 overflow-hidden rounded-3xl">
            <Row Icon={GraduationCap} title="Siswa" hint="Pilih namamu, lalu masukkan PIN" onClick={() => setMode('student')} />
            <Row Icon={ShieldCheck} title="Admin" hint="Kelola akun dan PIN siswa" onClick={() => setMode('admin')} />
            <Row Icon={Eye} title="Tamu" hint="Lihat, suka, dan balas sebagai Someone" onClick={() => login({ kind: 'guest' })} />
          </div>
          {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
          <p className="mt-6 text-center text-sm text-white/40">Lupa PIN? Minta admin kelas untuk mereset.</p>
        </section>
      )}

      {mode && !picked && (
        <section>
          <h2 className="mb-3 text-xl font-extrabold">{mode === 'student' ? 'Pilih namamu' : 'Pilih akun admin'}</h2>
          {mode === 'student' && <PinInfo className="mb-3" />}
          {mode === 'student' && (
            <input className="input mb-3" placeholder="Cari nama" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari nama" />
          )}
          <div className="glass max-h-[46vh] divide-y divide-white/10 overflow-y-auto rounded-3xl">
            {users === null && <p className="p-5 text-white/50">Memuat…</p>}
            {users !== null && list.length === 0 && (
              <p className="p-5 text-white/50">
                {mode === 'student' && !q ? 'Belum ada siswa. Minta admin membuatkan akunmu.' : 'Tidak ditemukan.'}
              </p>
            )}
            {list.map((u) => (
              <button key={u.id} onClick={() => setPicked(u)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-white/[0.06]">
                <Avatar user={u} size={40} />
                <UserName user={u} className="flex-1 font-semibold" />
                <ChevronRight size={18} className="text-white/30" />
              </button>
            ))}
          </div>
        </section>
      )}

      {picked && (
        <form onSubmit={(e) => { e.preventDefault(); login({ kind: 'user', id: picked.id, pin }); }} className="flex flex-col items-center text-center">
          <Avatar user={picked} size={72} />
          <p className="mt-3 text-xl font-extrabold"><UserName user={picked} badge={20} /></p>
          <p className="mb-5 mt-1 text-sm text-white/55">Masukkan PIN-mu</p>
          {picked.role === 'student' && <PinInfo compact className="mb-5 w-full text-left" />}
          <input
            className="input !py-4 text-center text-3xl tracking-[0.5em]"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            autoFocus
            maxLength={8}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            aria-label="PIN"
          />
          {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
          <button className="btn btn-primary mt-5 w-full !py-3.5 text-base" disabled={busy || pin.length < 4}>
            {busy ? 'Masuk…' : 'Masuk'}
          </button>
        </form>
      )}
    </main>
  );
}

function Row({ Icon, title, hint, onClick }: { Icon: LucideIcon; title: string; hint: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-white/[0.06] active:bg-white/10">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10"><Icon size={20} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold">{title}</span>
        <span className="block text-sm text-white/55">{hint}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-white/30" />
    </button>
  );
}

/** Info PIN untuk siswa: PIN awal = bulan + tanggal lahir (MMDD). */
function PinInfo({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <div className={`glass rounded-2xl px-4 py-3 text-sm leading-relaxed text-white/75 ${className}`}>
      <p>
        <span className="font-bold text-white">PIN kalian adalah bulan lahir dan tanggal lahir kalian</span>
        {' '}(format <span className="font-bold text-white">BBTT</span>). Contoh: lahir 9 September → <span className="font-bold text-white">0909</span>, lahir 31 Desember → <span className="font-bold text-white">1231</span>.
      </p>
      {!compact && <p className="mt-1.5 text-white/55">Kalian dapat menggantinya di pengaturan profil setelah masuk.</p>}
    </div>
  );
}