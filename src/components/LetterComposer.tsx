'use client';
import { Check, Search, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LETTER_TEMPLATES, letterTemplate, type LetterId } from '@/lib/letterTemplates';
import { Avatar } from './Avatar';
import { Letter } from './Letter';

interface Student { id: string; name: string; role: string; avatar: string | null }

const label = 'mb-2 block text-sm font-bold text-white/70';

/** Tulis surat: pilih teman (dari siswa terdaftar), pilih kertas, tulis pesan, lihat pratinjau, kirim. */
export function LetterComposer({ meId, meName, initialTo }: { meId: string; meName: string; initialTo: string | null }) {
  const router = useRouter();
  const [users, setUsers] = useState<Student[] | null>(null);
  const [to, setTo] = useState<string | null>(initialTo);
  const [q, setQ] = useState('');
  const [tplId, setTplId] = useState<LetterId>('bunga');
  const [text, setText] = useState('');
  const [fits, setFits] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    fetch('/api/users')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Student[]) => live && setUsers(list.filter((u) => u.id !== meId)))
      .catch(() => live && setUsers([]));
    return () => { live = false; };
  }, [meId]);

  const tpl = letterTemplate(tplId);
  const target = users?.find((u) => u.id === to) ?? null;
  const choices = useMemo(() => (users ?? []).filter((u) => u.name.toLowerCase().includes(q.trim().toLowerCase())), [users, q]);
  const body = text.trim();
  const over = text.length > tpl.maxChars;
  const onFit = useCallback((f: boolean) => setFits(f), []);
  const problem = !to ? 'Pilih dulu teman yang mau diberi surat.' : !body ? 'Tulis dulu pesan terima kasihmu.' : over ? `Terlalu panjang untuk kertas ini (maks ${tpl.maxChars} karakter).` : !fits ? 'Tulisanmu tidak muat di kertas ini. Persingkat atau pilih kertas lain.' : '';

  async function send() {
    if (problem || busy) return;
    setBusy(true); setError('');
    const res = await fetch('/api/apresiasi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to, text: body, template: tplId }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      router.push('/apresiasi?tab=terkirim');
      router.refresh();
      return;
    }
    setError(data?.error ?? 'Gagal mengirim. Coba lagi.');
    setBusy(false);
  }

  return (
    <div className="space-y-6 px-4 py-5">
      <section>
        <span className={label}>1. Untuk siapa?</span>
        {target ? (
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-3">
            <Avatar user={target} size={40} />
            <span className="min-w-0 flex-1 truncate font-bold">{target.name}</span>
            <button type="button" onClick={() => { setTo(null); setQ(''); }} className="text-sm font-bold text-white/60 hover:text-white">Ganti</button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama teman…" className="input !pl-10" />
            </div>
            <div className="max-h-60 overflow-y-auto rounded-2xl border border-white/10">
              {users === null ? (
                <p className="px-4 py-5 text-center text-sm text-white/50">Memuat daftar teman…</p>
              ) : choices.length === 0 ? (
                <p className="px-4 py-5 text-center text-sm text-white/50">Tidak ada teman dengan nama itu.</p>
              ) : (
                choices.map((u) => (
                  <button key={u.id} type="button" onClick={() => setTo(u.id)} className="flex w-full items-center gap-3 border-b border-white/5 px-3 py-2 text-left transition last:border-b-0 hover:bg-white/5">
                    <Avatar user={u} size={32} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{u.name}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      <section>
        <span className={label}>2. Pilih kertas surat</span>
        <div className="-mx-4 flex scroll-pl-4 snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {LETTER_TEMPLATES.map((t) => {
            const on = t.id === tplId;
            return (
              <button key={t.id} type="button" onClick={() => setTplId(t.id)} aria-pressed={on} className="shrink-0 snap-start text-center">
                <span className={`relative block overflow-hidden rounded-xl border-2 transition ${on ? 'border-white' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.file} alt="" draggable={false} loading="lazy" style={{ height: 132, aspectRatio: `${t.w} / ${t.h}` }} className="block object-cover" />
                  {on && <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-black"><Check size={13} strokeWidth={3} /></span>}
                </span>
                <span className={`mt-1.5 block text-[12px] font-bold ${on ? 'text-white' : 'text-white/50'}`}>{t.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <label htmlFor="isi-surat" className={label}>3. Tulis pesanmu</label>
        <textarea
          id="isi-surat"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={tpl.maxChars}
          rows={5}
          placeholder="Terima kasih sudah…"
          className="input !rounded-2xl"
        />
        <p className={`mt-1 text-right text-xs ${over ? 'text-red-400' : 'text-white/40'}`}>{text.length}/{tpl.maxChars}</p>
      </section>

      <section>
        <span className={label}>Pratinjau</span>
        <div className="mx-auto" style={{ width: `min(100%, 380px, calc(72dvh * ${tpl.w / tpl.h}))` }}>
          <Letter templateId={tplId} to={target?.name ?? 'temanmu'} from={meName} body={body || 'Tulis pesanmu di sini…'} onFit={onFit} className="rounded-md shadow-[0_14px_40px_rgba(0,0,0,0.6)]" />
        </div>
      </section>

      {(problem || error) && <p className={`text-sm ${error || !fits || over ? 'text-red-400' : 'text-white/55'}`}>{error || problem}</p>}
      <button type="button" onClick={send} disabled={!!problem || busy} className="btn btn-primary w-full"><Send size={17} /> {busy ? 'Mengirim…' : 'Kirim surat'}</button>
    </div>
  );
}
