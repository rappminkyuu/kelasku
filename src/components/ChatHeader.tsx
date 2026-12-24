'use client';
import { ChevronDown, ChevronLeft, ChevronUp, ImageIcon, MessageSquare, MoreHorizontal, Pencil, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ChatPrefs, COLORS, SHAPES, WALLS, wallCss } from '@/lib/chatPrefs';

const PILL = 'pointer-events-auto rounded-full border border-white/10 bg-neutral-900/85 shadow-lg backdrop-blur-xl';
const ICON = 'grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30';

/** Perkecil foto supaya muat disimpan sebagai wallpaper di perangkat. */
async function shrink(file: File) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

export function ChatHeader({
  back, title, subtitle, live, onTitle, href, messages, onJump, prefs, save,
}: {
  back: string;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  live?: boolean;
  onTitle?: () => void;
  href?: string | null;
  messages: { id: string; text: string; deleted?: boolean }[];
  onJump: (id: string) => void;
  prefs: ChatPrefs;
  save: (p: ChatPrefs) => boolean;
}) {
  const [unread, setUnread] = useState(0);
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<'wall' | 'nick' | 'bubble' | null>(null);
  const [q, setQ] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [nick, setNick] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch('/api/chats/unread', { cache: 'no-store' }).catch(() => null);
      if (res?.ok && !stop) setUnread((await res.json()).count ?? 0);
    };
    void load();
    const t = setInterval(load, 5000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  // Hasil pencarian, terbaru lebih dulu.
  const needle = q?.trim().toLowerCase() ?? '';
  const hits = needle ? messages.filter((m) => !m.deleted && m.text.toLowerCase().includes(needle)).map((m) => m.id).reverse() : [];
  const index = Math.min(at, Math.max(hits.length - 1, 0));
  const current = hits[index];
  const jumpRef = useRef(onJump);
  jumpRef.current = onJump;
  useEffect(() => { if (current) jumpRef.current(current); }, [current]);

  const open = (s: 'wall' | 'nick' | 'bubble') => { setMenu(false); setError(''); setNick(prefs.nick ?? ''); setSheet(s); };
  const apply = (p: ChatPrefs) => setError(save(p) ? '' : 'Tidak bisa disimpan: penyimpanan perangkat penuh atau diblokir.');

  const body = (
    <div className="min-w-0 px-5 text-center leading-tight">
      <div className="truncate text-[16px] font-extrabold">{title}</div>
      <p className={`truncate text-[12.5px] ${live ? 'text-green-400' : 'text-white/55'}`} suppressHydrationWarning>{subtitle}</p>
    </div>
  );
  const titleClass = `${PILL} flex h-12 min-w-0 max-w-full items-center justify-center`;

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center gap-2 px-2.5 pt-[max(env(safe-area-inset-top),10px)]">
        {q === null ? (
          <>
            <Link href={back} aria-label="Kembali" className={`${PILL} flex h-12 min-w-12 shrink-0 items-center justify-center gap-1 px-2`}>
              <ChevronLeft size={24} />
              {unread > 0 && <span className="mr-1 rounded-full bg-white px-1.5 text-[13px] font-extrabold leading-5 text-black">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <div className="flex min-w-0 flex-1 justify-center">
              {href ? <Link href={href} className={titleClass}>{body}</Link> : <button type="button" onClick={onTitle} className={titleClass}>{body}</button>}
            </div>
            <div className={`${PILL} flex h-12 shrink-0 items-center px-0.5`}>
              <button type="button" onClick={() => { setMenu(false); setQ(''); setAt(0); }} aria-label="Cari pesan" className={ICON}><Search size={21} /></button>
              <button type="button" onClick={() => setMenu((v) => !v)} aria-label="Menu chat" aria-expanded={menu} className={ICON}><MoreHorizontal size={22} /></button>
            </div>
          </>
        ) : (
          <div className={`${PILL} flex h-12 w-full items-center pl-4 pr-0.5`}>
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder="Cari pesan…" aria-label="Cari pesan" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
            <span className="shrink-0 px-1 text-[12px] text-white/55" aria-live="polite">{needle ? (hits.length ? `${index + 1}/${hits.length}` : 'Tidak ada') : ''}</span>
            <button type="button" aria-label="Hasil lebih lama" disabled={index >= hits.length - 1} onClick={() => setAt(index + 1)} className={ICON}><ChevronUp size={20} /></button>
            <button type="button" aria-label="Hasil lebih baru" disabled={index === 0} onClick={() => setAt(index - 1)} className={ICON}><ChevronDown size={20} /></button>
            <button type="button" aria-label="Tutup pencarian" onClick={() => setQ(null)} className={ICON}><X size={20} /></button>
          </div>
        )}
      </header>

      {menu && (
        <>
          <button type="button" aria-label="Tutup menu" onClick={() => setMenu(false)} className="fixed inset-0 z-40 cursor-default" />
          <div className="absolute right-2.5 top-[calc(max(env(safe-area-inset-top),10px)+56px)] z-50 w-56 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 py-1 shadow-2xl">
            {([['wall', 'Ubah wallpaper', ImageIcon], ['nick', 'Ganti nama chat', Pencil], ['bubble', 'Ganti bubble chat', MessageSquare]] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" onClick={() => open(id)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold hover:bg-white/10">
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>
        </>
      )}

      {sheet && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/50" onClick={() => setSheet(null)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-t-3xl border border-white/10 bg-neutral-900 p-5 pb-[max(env(safe-area-inset-bottom),20px)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold">{sheet === 'wall' ? 'Wallpaper' : sheet === 'nick' ? 'Nama chat' : 'Bubble chat'}</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label="Tutup" className={ICON}><X size={20} /></button>
            </div>

            {sheet === 'wall' && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {WALLS.map((w) => (
                    <button key={w.id} type="button" onClick={() => apply({ wall: w.id })} className={`flex h-24 items-end justify-center rounded-2xl border-2 pb-2 text-[12px] font-bold ${(prefs.wall ?? 'hitam') === w.id ? 'border-white' : 'border-white/15'}`} style={{ background: wallCss(w.id) }}>{w.label}</button>
                  ))}
                </div>
                <button type="button" onClick={() => file.current?.click()} className="mt-3 w-full rounded-full bg-white py-3 text-sm font-extrabold text-black">Pilih foto dari galeri</button>
                <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try { apply({ wall: await shrink(f) }); } catch { setError('Foto ini tidak bisa dibuka. Coba foto lain.'); }
                }} />
              </>
            )}

            {sheet === 'nick' && (
              <form onSubmit={(e) => { e.preventDefault(); apply({ nick: nick.trim() }); setSheet(null); }}>
                <input autoFocus value={nick} maxLength={40} onChange={(e) => setNick(e.target.value)} placeholder="Nama untuk chat ini" aria-label="Nama untuk chat ini" className="input" />
                <p className="mt-2 text-[12.5px] text-white/50">Hanya kamu yang melihatnya. Kosongkan untuk memakai nama asli.</p>
                <button type="submit" className="mt-3 w-full rounded-full bg-white py-3 text-sm font-extrabold text-black">Simpan nama</button>
              </form>
            )}

            {sheet === 'bubble' && (
              <>
                <div className="flex justify-between">
                  {COLORS.map((c) => (
                    <button key={c.id} type="button" onClick={() => apply({ color: c.id })} aria-label={c.label} aria-pressed={(prefs.color ?? 'putih') === c.id} className={`h-11 w-11 rounded-full border-4 ${(prefs.color ?? 'putih') === c.id ? 'border-neutral-500' : 'border-transparent'}`} style={{ background: c.hex }} />
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {SHAPES.map((s) => (
                    <button key={s.id} type="button" onClick={() => apply({ shape: s.id })} className={`border py-2.5 text-sm font-bold ${(prefs.shape ?? 'bulat') === s.id ? 'border-white bg-white/15' : 'border-white/15'}`} style={{ borderRadius: s.r, borderBottomRightRadius: s.tail }}>{s.label}</button>
                  ))}
                </div>
              </>
            )}
            {error && <p role="alert" className="mt-3 text-[13px] text-red-400">{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}
