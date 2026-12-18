'use client';
import { AlertTriangle, Link2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DIALOG_EVENT, type DialogReq } from '@/lib/dialog';

const dangerous = (m: string) => /^(Hapus|Keluar|Keluarkan|Berhenti)/i.test(m);

/** Dialog konfirmasi bergaya aplikasi, menggantikan kotak bawaan browser. Dipasang sekali di layout. */
export function DialogHost() {
  const [req, setReq] = useState<DialogReq | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      e.preventDefault(); // tandai: sudah ditangani
      setReq((cur) => {
        if (cur?.kind === 'confirm') cur.resolve(false);
        return (e as CustomEvent<DialogReq>).detail;
      });
    };
    window.addEventListener(DIALOG_EVENT, onOpen);
    return () => window.removeEventListener(DIALOG_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!req) return;
    const t = setTimeout(() => {
      if (req.kind === 'link') inputRef.current?.select();
      else okRef.current?.focus();
    }, 30);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(t); document.body.style.overflow = prev; };
  }, [req]);

  if (!req) return null;

  const close = (ok: boolean) => {
    if (req.kind === 'confirm') req.resolve(ok);
    else req.resolve();
    setReq(null);
  };
  const danger = req.kind === 'confirm' && dangerous(req.message);
  const confirmLabel = danger ? (/^Hapus/i.test(req.message) ? 'Hapus' : 'Ya, lanjut') : 'Ya';

  return (
    <div
      className="fixed inset-0 z-[300] grid place-items-center px-6"
      role="alertdialog"
      aria-modal="true"
      aria-label={req.message}
      onKeyDown={(e) => { if (e.key === 'Escape') close(false); }}
    >
      <button aria-label="Tutup" onClick={() => close(false)} className="dialog-fade absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="dialog-pop relative w-full max-w-sm rounded-[28px] border border-white/10 bg-[#141517] p-6 shadow-2xl shadow-black/60">
        <div className={`mb-4 grid h-12 w-12 place-items-center rounded-full ${danger ? 'bg-red-500/15 text-red-400' : 'bg-white/10 text-white'}`}>
          {req.kind === 'link' ? <Link2 size={22} /> : <AlertTriangle size={22} />}
        </div>
        <p className="text-[17px] font-bold leading-snug">{req.kind === 'link' ? req.message : danger ? 'Yakin?' : 'Konfirmasi'}</p>
        {req.kind === 'confirm' && <p className="mt-1.5 text-[15px] leading-relaxed text-white/60">{req.message}</p>}
        {req.kind === 'link' && (
          <input ref={inputRef} readOnly value={req.value} onFocus={(e) => e.currentTarget.select()} className="input mt-3 !py-2.5 text-sm" />
        )}
        <div className="mt-6 flex gap-3">
          {req.kind === 'confirm' ? (
            <>
              <button type="button" onClick={() => close(false)} className="btn btn-ghost flex-1">Batal</button>
              <button
                ref={okRef}
                type="button"
                onClick={() => close(true)}
                className={`btn flex-1 ${danger ? 'bg-red-500 text-white hover:bg-red-500/90' : 'btn-primary'}`}
              >
                {confirmLabel}
              </button>
            </>
          ) : (
            <button type="button" onClick={() => close(true)} className="btn btn-primary flex-1">Tutup</button>
          )}
        </div>
      </div>
    </div>
  );
}