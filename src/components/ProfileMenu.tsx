'use client';
import { Check, KeyRound, Pencil, Settings, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copyText } from '@/lib/clipboard';
import { linkBox } from '@/lib/dialog';
import type { PublicUser } from '@/lib/types';
import { GhostModeToggle } from './GhostModeToggle';
import { LogoutButton } from './LogoutButton';
import { ChangePin, EditProfile } from './ProfileSettings';

type Panel = 'edit' | 'settings' | null;

/** Menu pojok kiri profil (ala titik tiga TikTok): Edit profil, Bagikan profil, Pengaturan dan privasi. */
export function ProfileMenu({ user }: { user: PublicUser }) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [shared, setShared] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  useEffect(() => {
    if (!panel) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
    document.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', esc); };
  }, [panel]);

  async function share() {
    setOpen(false);
    const url = `${location.origin}/u/${user.id}`;
    try {
      if (navigator.share) return void (await navigator.share({ title: user.name, url }));
    } catch { return; /* dibatalkan */ }
    if (await copyText(url)) {
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } else linkBox('Salin link profil ini:', url);
  }

  const item = 'flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-bold hover:bg-white/10';

  return (
    <>
      <div ref={ref} className="absolute left-3 top-3 z-10">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label="Menu profil"
          aria-expanded={open}
          aria-haspopup="menu"
          className="grid h-10 w-10 place-items-center rounded-full bg-black/55 backdrop-blur transition hover:bg-black/75 active:scale-90"
        >
          {shared ? <Check size={20} className="pop" /> : <Settings size={20} />}
        </button>
        {open && (
          <div role="menu" className="glass-nav dialog-pop absolute left-0 top-12 w-64 origin-top-left overflow-hidden rounded-2xl">
            <button role="menuitem" onClick={() => { setOpen(false); setPanel('edit'); }} className={item}><Pencil size={18} /> Edit profil</button>
            <button role="menuitem" onClick={share} className={item}><Share2 size={18} /> Bagikan profil</button>
            <button role="menuitem" onClick={() => { setOpen(false); setPanel('settings'); }} className={`${item} border-t border-white/10`}><KeyRound size={18} /> Pengaturan dan privasi</button>
          </div>
        )}
      </div>

      {panel && (
        <div className="fixed inset-0 z-[300] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={panel === 'edit' ? 'Edit profil' : 'Pengaturan dan privasi'}>
          <button aria-label="Tutup" onClick={() => setPanel(null)} className="dialog-fade absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="dialog-pop relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#141517] shadow-2xl shadow-black/60 sm:rounded-[28px]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-lg font-extrabold">{panel === 'edit' ? 'Edit profil' : 'Pengaturan dan privasi'}</h2>
              <button onClick={() => setPanel(null)} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
            </div>
            <div className="overflow-y-auto overscroll-contain">
              {panel === 'edit' ? (
                <EditProfile me={user} onSaved={() => setPanel(null)} />
              ) : (
                <div className="divide-y divide-white/10">
                  <GhostModeToggle />
                  <section>
                    <h3 className="flex items-center gap-2 px-4 pt-4 text-base font-extrabold"><KeyRound size={17} /> Ubah PIN</h3>
                    <ChangePin />
                  </section>
                  <div className="flex items-center justify-center gap-2 px-4 py-6"><LogoutButton /></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
