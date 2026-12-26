'use client';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Avatar } from '../Avatar';
import type { overview } from '@/lib/ww/store';

type Data = Awaited<ReturnType<typeof overview>>;
const dt = (ms: number) => new Date(ms).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const TOP = [['wins', '🏆 Top Menang'], ['games', '💪 Rajin'], ['wolfWins', '🎭 Nyamar']] as const;

export function WerewolfHome({ meId }: { meId: string }) {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<'room' | 'top' | 'hist'>('room');
  const [sort, setSort] = useState<'wins' | 'games' | 'wolfWins'>('wins');
  const [isPublic, setPublic] = useState(true);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/werewolf', { cache: 'no-store' }).catch(() => null);
    if (res?.ok) setData(await res.json());
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function post(body: object) {
    setBusy(true); setError('');
    const res = await fetch('/api/werewolf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok && d?.code) return router.push(`/werewolf/${d.code}`);
    setError(d?.error ?? 'Gagal, coba lagi'); setBusy(false); load();
  }

  const pill = (on: boolean) => `flex-1 rounded-full py-2 text-sm font-bold transition ${on ? 'bg-white text-black' : 'border border-white/15 text-white/70 hover:bg-white/10'}`;
  const ranked = [...(data?.stats ?? [])].filter((s) => s[sort] > 0).sort((a, b) => b[sort] - a[sort]).slice(0, 20);

  return (
    <div className="space-y-3 p-4">
      <div className="flex gap-2">
        {([['room', 'Room'], ['top', 'Peringkat'], ['hist', 'Riwayat']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={pill(tab === k)}>{l}</button>
        ))}
      </div>
      {error && <p className="rounded-xl border border-red-500/40 px-4 py-2 text-sm text-red-400">{error}</p>}

      {tab === 'room' && (
        <>
          {data?.mine && <Link href={`/werewolf/${data.mine}`} className="btn btn-primary w-full">Lanjutkan di room {data.mine}</Link>}
          {!data?.mine && (
            <>
              <section className="glass space-y-3 rounded-2xl p-4">
                <h2 className="font-extrabold">Buat room</h2>
                <div className="flex gap-2">
                  <button onClick={() => setPublic(true)} className={pill(isPublic)}>🌐 Publik</button>
                  <button onClick={() => setPublic(false)} className={pill(!isPublic)}>🔒 Privat</button>
                </div>
                <p className="text-xs text-white/50">{isPublic ? 'Muncul di daftar room.' : 'Hanya bisa masuk lewat kode atau link.'}</p>
                <button disabled={busy} onClick={() => post({ action: 'create', isPublic })} className="btn btn-primary w-full">Buat room</button>
              </section>
              <form onSubmit={(e) => { e.preventDefault(); post({ action: 'join', code }); }} className="glass flex gap-2 rounded-2xl p-4">
                <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={4} placeholder="Kode room" aria-label="Kode room" className="input min-w-0 flex-1 uppercase" />
                <button disabled={busy || code.length < 4} className="btn btn-primary">Masuk</button>
              </form>
            </>
          )}
          <section className="glass rounded-2xl p-4">
            <h2 className="mb-2 font-extrabold">Room publik</h2>
            {!data ? <p className="text-sm text-white/50">Memuat…</p> : !data.rooms.length ? <p className="text-sm text-white/50">Belum ada room. Buat yang pertama!</p> : data.rooms.map((r) => (
              <div key={r.code} className="flex items-center gap-3 border-t border-white/10 py-2 first:border-0">
                <div className="min-w-0 flex-1"><b className="tracking-widest">{r.code}</b><div className="truncate text-xs text-white/50">host {r.host} · {r.count} pemain</div></div>
                <button disabled={busy} onClick={() => post({ action: 'join', code: r.code })} className="btn btn-ghost !py-1.5">Gabung</button>
              </div>
            ))}
          </section>
        </>
      )}

      {tab === 'top' && (
        <>
          <div className="flex gap-2">{TOP.map(([k, l]) => <button key={k} onClick={() => setSort(k)} className={pill(sort === k)}>{l}</button>)}</div>
          <section className="glass rounded-2xl p-4">
            {!ranked.length && <p className="text-sm text-white/50">Belum ada data.</p>}
            {ranked.map((s, i) => (
              <div key={s.id} className={`flex items-center gap-3 py-2 ${s.id === meId ? 'font-extrabold' : ''}`}>
                <span className="w-6 text-sm text-white/50">{i + 1}</span>
                <Avatar user={s} size={32} />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <b>{s[sort]}</b>
              </div>
            ))}
          </section>
        </>
      )}

      {tab === 'hist' && (
        <section className="glass rounded-2xl p-4">
          {!data?.history.length && <p className="text-sm text-white/50">Belum ada permainan selesai.</p>}
          {data?.history.map((g) => {
            const me = g.players.find((p) => p.uid === meId);
            return (
              <Link key={g.id} href={`/werewolf/replay/${g.id}`} className="block border-t border-white/10 py-3 first:border-0">
                <b>{g.title}</b>
                <div className="text-xs text-white/50">{dt(g.endedAt)} · {g.players.length} pemain · kamu: {me?.rl} {me?.win ? '🏆 menang' : '💀 kalah'}</div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
