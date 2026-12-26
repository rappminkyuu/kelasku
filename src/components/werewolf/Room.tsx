'use client';
import { ArrowLeft, Copy, Music2, SendHorizonal, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmBox, linkBox } from '@/lib/dialog';
import type { View } from '@/lib/ww/engine';
import { Avatar } from '../Avatar';
import { Bubble, Card, CHANNEL, ChatMsg, PHASE, Rich, TornCard, cardUrl } from './parts';

const BANNER: Record<string, string> = { head: '👑 Pilih Kepala Desa', night: '🌙 Malam', morning: '🌅 Pagi Hari', day: '☀️ Waktu Diskusi', vote: '🗳️ Waktu Voting' };
type Tab = 'aksi' | 'chat' | 'pemain' | 'pesan';
type Overlay = 'reveal' | 'death' | 'card' | 'result' | null;
type Song = { id: string; title: string; artist: string };
const post = (url: string, body: object) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function WerewolfRoom({ code, meId }: { code: string; meId: string }) {
  const router = useRouter();
  const [view, setView] = useState<View | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [tab, setTab] = useState<Tab>('aksi');
  const [ch, setCh] = useState('main');
  const [error, setError] = useState('');
  const [fatal, setFatal] = useState('');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [banner, setBanner] = useState('');
  const [seen, setSeen] = useState({ chat: 0, pm: 0 });
  const [clock, setClock] = useState(0);
  const cursor = useRef({ round: -1, after: 0, stamp: 0 });
  const skew = useRef(0);
  const prev = useRef<View | null>(null);
  const api = `/api/werewolf/${code}`;

  // ---- polling: berurutan, tidak pernah menumpuk ----
  const running = useRef<Promise<void> | null>(null);
  const load = useCallback(() => (running.current ??= (async () => {
    try {
      const { round, after } = cursor.current;
      const res = await fetch(`${api}?round=${round}&after=${after}`, { cache: 'no-store' });
      if (res.status === 404 || res.status === 401) return setFatal('Room sudah ditutup atau kamu bukan lagi anggotanya.');
      if (!res.ok) return;
      const d: { view: View; messages: ChatMsg[] } = await res.json();
      const fresh = d.view.round !== cursor.current.round;
      cursor.current = { round: d.view.round, after: d.messages.at(-1)?.id ?? (fresh ? 0 : cursor.current.after), stamp: Date.now() };
      skew.current = d.view.now - Date.now();
      setMsgs((old) => (fresh ? d.messages : d.messages.length ? [...old, ...d.messages] : old));
      if (fresh) setSeen({ chat: 0, pm: 0 });
      setView(d.view);
    } catch { /* offline: coba lagi */ }
  })().finally(() => { running.current = null; })), [api]);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      if (!document.hidden) await load();
      if (!stop) timer = setTimeout(loop, 1500);
    };
    (async () => {
      // buka link undangan = otomatis gabung
      const res = await post('/api/werewolf', { action: 'join', code }).catch(() => null);
      if (res && !res.ok) return setFatal((await res.json().catch(() => ({}))).error ?? 'Tidak bisa masuk room');
      if (!stop) loop();
    })();
    return () => { stop = true; clearTimeout(timer); };
  }, [code, load]);

  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  // ---- efek saat fase berubah ----
  useEffect(() => {
    const old = prev.current;
    prev.current = view;
    if (!view) return;
    if (view.state === 'lobby') {
      if (old?.state === 'play' && view.last) { setOverlay('result'); setTab('aksi'); setBanner(''); }
      return;
    }
    if (old?.state === 'lobby') { setOverlay(null); setTab('aksi'); setCh('main'); }
    if (view.phase === 'intro' && (!old || old.state === 'lobby')) setOverlay('reveal');
    if (old?.me?.alive && view.me && !view.me.alive) {
      setOverlay('death');
      if (view.players.find((p) => p.uid === meId)?.cause === 'vote') new Audio('/werewolf/the-end.mp3').play().catch(() => {});
    }
    if (BANNER[view.phase] && (!old || old.phase !== view.phase || old.night !== view.night)) {
      setBanner(BANNER[view.phase] + (view.phase === 'night' ? ` ${view.night}` : ''));
    }
  }, [view, meId]);
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(''), 2600);
    return () => clearTimeout(t);
  }, [banner]);

  async function act(body: object) {
    setError('');
    const res = await post(api, body).catch(() => null);
    if (!res?.ok) setError((await res?.json().catch(() => null))?.error ?? 'Gagal, coba lagi');
    await running.current;
    await load();
    return !!res?.ok;
  }
  async function leave() {
    if (view?.state === 'play' && view.me?.alive && !(await confirmBox('Keluar sekarang berarti dianggap mati. Yakin?'))) return;
    await post(api, { action: 'leave' }).catch(() => null);
    router.push('/werewolf');
  }

  // ---- angka belum dibaca ----
  const chatCount = msgs.filter((m) => m.ch !== 'pm').length;
  const pmCount = msgs.length - chatCount;
  useEffect(() => { if (tab === 'chat') setSeen((s) => ({ ...s, chat: chatCount })); }, [tab, chatCount]);
  useEffect(() => { if (tab === 'pesan') setSeen((s) => ({ ...s, pm: pmCount })); }, [tab, pmCount]);

  if (fatal) return (
    <div className="space-y-4 p-8 text-center">
      <p className="text-white/70">{fatal}</p>
      <Link href="/werewolf" className="btn btn-primary">Kembali</Link>
    </div>
  );
  if (!view) return <p className="p-8 text-center text-white/50">Masuk ke desa…</p>;

  const play = view.state === 'play';
  const me = view.me;
  const left = view.endsAt ? Math.max(0, Math.ceil((view.endsAt - (clock + skew.current)) / 1000)) : 0;
  const host = view.host === meId;
  const chat = (channel: string, open: boolean, height: string) => (
    <ChatBox key={channel} msgs={msgs.filter((m) => m.ch === channel)} meId={meId} open={open} height={height} placeholder={`Pesan ke ${CHANNEL[channel]}`}
      onSend={channel === 'pm' ? undefined : (text) => act({ action: 'chat', ch: channel, text })} />
  );

  return (
    <main className={view.phase === 'night' ? 'ww-night' : ''}>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/80 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-3 px-4">
          <button onClick={() => router.push('/werewolf')} aria-label="Kembali" className="-ml-2 grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={20} /></button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-extrabold">{play ? `${PHASE[view.phase] ?? view.phase}${view.phase === 'night' ? ` ${view.night}` : ''}` : `Room ${view.code}`}</h1>
          {view.music && <Music music={view.music} />}
          {play && me && <>
            <span className="text-xs text-white/60">👥 {view.aliveN}</span>
            <span className={`w-9 text-right text-sm font-extrabold tabular-nums ${left <= 10 ? 'text-red-400' : ''}`}>{left}s</span>
            <button onClick={() => setOverlay('card')} className="rounded-full border border-white/20 px-3 py-1 text-xs font-bold">🃏 Kartu</button>
          </>}
        </div>
        {play && <div className="h-0.5 bg-white/10"><div className="h-full bg-white transition-[width] duration-500" style={{ width: `${Math.min(100, (left * 1000 * 100) / view.total)}%` }} /></div>}
      </header>
      {error && <button onClick={() => setError('')} className="mx-4 mt-3 block w-[calc(100%-2rem)] rounded-xl border border-red-500/40 px-4 py-2 text-left text-sm text-red-400">{error}</button>}

      {!play && <Lobby view={view} meId={meId} host={host} act={act} leave={leave} chat={chat('main', true, 'h-[34dvh]')} />}

      {play && me && (
        <div className="space-y-3 p-4">
          {tab === 'aksi' && <>
            <section className="glass rounded-2xl p-4">
              <button onClick={() => setOverlay('card')} className="mx-auto block w-40" aria-label="Perbesar kartu">{me.alive ? <Card role={me.role} /> : <TornCard role={me.role} />}</button>
              <p className="mt-3 text-center font-extrabold">{me.roleName}</p>
              <p className="text-center text-xs text-white/50">{me.team}{me.alive ? '' : ' · 💀 mati'}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-white/80"><Rich text={me.desc} /></p>
              {!!me.mates.length && <p className="mt-2 text-sm"><b>🐺 Rekan serigala:</b> {me.mates.map((m) => `${m.name} (${m.role})`).join(', ')}</p>}
              {me.target && <p className="mt-2 text-sm">🎯 Targetmu: <b>{me.target}</b></p>}
              {me.lover && <p className="mt-2 text-sm">💘 Pasanganmu: <b>{me.lover}</b></p>}
              {me.potion && <p className="mt-2 text-sm">🧪 💚 {me.potion.heal ? 'ada' : 'habis'} · ☠️ {me.potion.poison ? 'ada' : 'habis'}</p>}
            </section>
            {view.polls.map((q) => (
              <section key={q.id} className="glass space-y-1.5 rounded-2xl p-4">
                <h3 className="font-extrabold">{q.title}</h3>
                {q.options.map((o) => (
                  <button key={o.value} onClick={() => act({ action: 'vote', poll: q.id, value: o.value })} className={`flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition active:scale-[0.99] ${q.my === o.value ? 'border-white bg-white text-black' : 'border-white/15 hover:bg-white/10'}`}>
                    <span>{o.label}</span>{q.pub && <span className="tabular-nums">{q.votes.filter((v) => v.value === o.value).length}</span>}
                  </button>
                ))}
                {q.my != null && <button onClick={() => act({ action: 'vote', poll: q.id, value: null })} className="text-xs text-white/60 underline">Batalkan pilihan</button>}
                {!!q.votes.length && <p className="pt-1 text-xs text-white/50">{q.votes.map((v) => `${v.who} → ${q.options.find((o) => o.value === v.value)?.label ?? v.value}`).join(' · ')}</p>}
              </section>
            ))}
            {!view.polls.length && <p className="py-2 text-center text-sm text-white/50">{me.alive ? 'Belum ada aksi. Tunggu giliranmu.' : 'Kamu sudah mati. Tonton dari tab Chat & Pemain, obrolan arwah ada di 💀 Arwah.'}</p>}
          </>}

          {tab === 'chat' && (() => {
            const current = view.channels.find((c) => c.id === ch) ?? view.channels[0];
            return <>
              <div className="flex gap-2 overflow-x-auto">
                {view.channels.map((c) => <button key={c.id} onClick={() => setCh(c.id)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${current.id === c.id ? 'bg-white text-black' : 'border border-white/15'}`}>{c.label}{c.open ? '' : ' 🔒'}</button>)}
              </div>
              {chat(current.id, current.open, 'h-[calc(100dvh-19rem)]')}
            </>;
          })()}

          {tab === 'pemain' && <>
            <div className="grid grid-cols-2 gap-2">
              {view.players.map((p) => (
                <div key={p.uid} className={`glass flex items-center gap-2 rounded-2xl p-2.5 ${p.alive ? '' : 'opacity-60'}`}>
                  {!p.alive && p.role ? <div className="w-9 shrink-0"><TornCard role={p.role} /></div> : <Avatar user={p} size={36} />}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{p.no}. {p.name} {p.uid === view.head ? '👑' : ''}</div>
                    <div className="truncate text-xs text-white/50">{p.alive ? (p.online ? '✅ hidup' : '📴 offline') : `💀 ${p.rl ?? ''}`}</div>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={leave} className="btn btn-danger w-full">Keluar dari game</button>
          </>}

          {tab === 'pesan' && chat('pm', false, 'h-[calc(100dvh-15rem)]')}
        </div>
      )}

      {play && (
        <nav aria-label="Menu game" className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),14px)]">
          <div className="glass-nav flex w-full max-w-md rounded-full p-1.5">
            {([['aksi', '🎯', 'Aksi', view.polls.filter((q) => q.my == null).length], ['chat', '💬', 'Chat', tab === 'chat' ? 0 : chatCount - seen.chat], ['pemain', '👥', 'Pemain', 0], ['pesan', '🔒', 'Pribadi', tab === 'pesan' ? 0 : pmCount - seen.pm]] as const).map(([k, icon, label, n]) => (
              <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined} className={`relative flex-1 rounded-full py-2 text-[10px] font-semibold ${tab === k ? 'bg-white/15 text-white' : 'text-white/50'}`}>
                <span className="block text-lg leading-6">{icon}</span>{label}
                {n > 0 && <span className="absolute right-3 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-extrabold text-black">{n > 99 ? '99+' : n}</span>}
              </button>
            ))}
          </div>
        </nav>
      )}

      {banner && (
        <div aria-live="polite" className="dialog-fade pointer-events-none fixed inset-0 z-40 grid place-items-center bg-black/60">
          <p className="dialog-pop px-6 text-center text-3xl font-extrabold">{banner}</p>
        </div>
      )}

      {overlay && (
        <div role="dialog" aria-modal="true" className="dialog-fade fixed inset-0 z-50 overflow-y-auto bg-black/95 p-6">
          <div className="mx-auto flex min-h-full max-w-xs flex-col items-center justify-center gap-4 text-center">
            {overlay === 'reveal' && me && <>
              <p className="text-sm font-bold text-white/60">PEMBAGIAN ROLE</p>
              <div className="ww-flip w-56"><div>
                <div className="face back">🐺</div>
                <div className="face front"><div className="ww-card" style={{ backgroundImage: `url(${cardUrl(me.role)})` }} /></div>
              </div></div>
              <p className="text-sm text-white/60">Kamu adalah</p>
              <p className="-mt-3 text-2xl font-extrabold">{me.roleName}</p>
              <button onClick={() => setOverlay(null)} className="btn btn-primary w-full">Siap!</button>
            </>}
            {overlay === 'death' && me && <>
              <p className="text-xl font-extrabold">{view.players.find((p) => p.uid === meId)?.cause === 'vote' ? '🗳️ Kamu di-vote keluar' : '💀 Kamu mati'}</p>
              <div className="w-52"><TornCard role={me.role} animate /></div>
              <button onClick={() => setOverlay(null)} className="btn btn-primary w-full">Nonton dulu</button>
              <button onClick={leave} className="btn btn-ghost w-full">Keluar dari room</button>
            </>}
            {overlay === 'card' && me && <>
              <div className="w-64">{me.alive ? <Card role={me.role} /> : <TornCard role={me.role} />}</div>
              <button onClick={() => setOverlay(null)} className="btn btn-ghost w-full">Tutup</button>
            </>}
            {overlay === 'result' && view.last && <>
              <p className="text-2xl font-extrabold">{view.last.title}</p>
              <Results last={view.last} />
              <button onClick={() => setOverlay(null)} className="btn btn-primary w-full">Kembali ke lobby</button>
              <Link href={`/werewolf/replay/${view.last.id}`} className="btn btn-ghost w-full">Lihat replay chat</Link>
            </>}
          </div>
        </div>
      )}
    </main>
  );
}

const Results = ({ last }: { last: NonNullable<View['last']> }) => (
  <div className="w-full text-left text-sm">
    {last.players.map((p) => (
      <div key={p.uid} className="flex justify-between gap-2 border-t border-white/10 py-1.5">
        <span className="min-w-0 truncate">{p.alive ? '' : '💀 '}{p.name} <span className="text-white/50">{p.rl}</span></span>
        {p.win && <span>🏆</span>}
      </div>
    ))}
  </div>
);

/** Chat khusus game. */
function ChatBox({ msgs, meId, open, height, placeholder, onSend }: { msgs: ChatMsg[]; meId: string; open: boolean; height: string; placeholder: string; onSend?: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs.length]);
  return (
    <div className="space-y-2">
      <div ref={box} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }} className={`${height} min-h-[200px] space-y-2 overflow-y-auto`}>
        {!msgs.length && <p className="py-6 text-center text-sm text-white/40">Belum ada pesan.</p>}
        {msgs.map((m) => <Bubble key={m.id} m={m} mine={m.uid === meId} />)}
      </div>
      {onSend && (open ? (
        <form className="flex gap-2" onSubmit={async (e) => {
          e.preventDefault();
          const value = text.trim();
          if (!value) return;
          setText(''); stick.current = true;
          if (!(await onSend(value))) setText(value);
        }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={placeholder} aria-label={placeholder} className="input min-w-0 flex-1" />
          <button aria-label="Kirim" className="btn btn-primary !px-4"><SendHorizonal size={18} /></button>
        </form>
      ) : <p className="py-3 text-center text-sm text-white/50">🔒 Chat ini sedang ditutup.</p>)}
    </div>
  );
}

function Lobby({ view, meId, host, act, leave, chat }: { view: View; meId: string; host: boolean; act: (b: object) => Promise<boolean>; leave: () => void; chat: React.ReactNode }) {
  const [songs, setSongs] = useState<Song[] | null>(null);
  const need = view.min - view.players.length;
  const copy = async () => {
    const link = `${location.origin}/werewolf/${view.code}`;
    try { await navigator.clipboard.writeText(link); await linkBox('Link room disalin', link); } catch { await linkBox('Salin link ini', link); }
  };
  return (
    <div className="space-y-3 p-4">
      <section className="glass rounded-2xl p-4 text-center">
        <p className="text-4xl font-extrabold tracking-[0.3em]">{view.code}</p>
        <p className="mb-3 text-xs text-white/50">{view.isPublic ? '🌐 Publik' : '🔒 Privat'} · {view.players.length}/{view.max} pemain (min {view.min})</p>
        <button onClick={copy} className="btn btn-ghost"><Copy size={16} />Salin link</button>
      </section>
      {view.last && (
        <Link href={`/werewolf/replay/${view.last.id}`} className="glass block rounded-2xl px-4 py-3 text-sm font-bold">Game terakhir: {view.last.title} · lihat replay ›</Link>
      )}
      <section className="glass rounded-2xl p-4">
        <h2 className="mb-2 font-extrabold">💬 Chat game</h2>
        {chat}
      </section>
      <section className="glass rounded-2xl p-4">
        <h2 className="mb-1 font-extrabold">Pemain</h2>
        {view.players.map((p) => (
          <div key={p.uid} className="flex items-center gap-3 py-1.5">
            <Avatar user={p} size={32} />
            <span className="min-w-0 flex-1 truncate text-sm">{p.name}{p.uid === view.host && <span className="ml-2 rounded-full bg-white px-2 text-[10px] font-extrabold text-black">HOST</span>}{!p.online && <span className="ml-2 text-xs text-white/40">offline</span>}</span>
            {host && p.uid !== meId && <button onClick={() => act({ action: 'kick', uid: p.uid })} className="btn btn-danger !px-3 !py-1 text-xs">Kick</button>}
          </div>
        ))}
      </section>
      {host && (
        <section className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-sm font-bold">🎵 {view.music ? `${view.music.title} — ${view.music.artist}` : 'Lagu room'}</span>
            {view.music
              ? <button onClick={() => act({ action: 'music' })} className="text-xs text-red-400">Hapus</button>
              : <button onClick={() => fetch('/api/songs').then((r) => r.json()).then((d) => setSongs(d.songs ?? []))} className="btn btn-ghost !py-1 text-xs">Pilih</button>}
          </div>
          {songs && !view.music && (
            <div className="mt-2 max-h-48 overflow-y-auto">
              {!songs.length && <p className="text-sm text-white/50">Belum ada lagu dari admin.</p>}
              {songs.map((s) => <button key={s.id} onClick={() => act({ action: 'music', id: s.id })} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/10"><b>{s.title}</b> · {s.artist}</button>)}
            </div>
          )}
        </section>
      )}
      {host ? <>
        <button onClick={() => act({ action: 'start' })} disabled={need > 0} className="btn btn-primary w-full">{need > 0 ? `Butuh ${need} pemain lagi` : 'Mulai game'}</button>
        <button onClick={() => act({ action: 'close' })} className="btn btn-danger w-full">Tutup room</button>
      </> : <>
        <p className="text-center text-sm text-white/50">Menunggu host memulai…</p>
        <button onClick={leave} className="btn btn-danger w-full">Keluar room</button>
      </>}
    </div>
  );
}

function Music({ music }: { music: NonNullable<View['music']> }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  // browser hanya mengizinkan suara setelah layar disentuh
  useEffect(() => {
    const start = () => { audio.current?.play().catch(() => {}); };
    start();
    document.addEventListener('pointerdown', start, { once: true });
    return () => document.removeEventListener('pointerdown', start);
  }, [music.audio]);
  const Icon = muted ? VolumeX : playing ? Volume2 : Music2;
  return (
    <>
      <audio ref={audio} src={music.audio} loop muted={muted} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button title={`${music.title} — ${music.artist}`} aria-label="Lagu room" onClick={() => { if (!playing) { setMuted(false); audio.current?.play().catch(() => {}); } else setMuted(!muted); }} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><Icon size={18} /></button>
    </>
  );
}
