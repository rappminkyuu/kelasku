'use client';
import { useEffect } from 'react';

/** Detak kehadiran: online selama aplikasi terlihat, offline saat ditutup / disembunyikan. */
export function PresencePing() {
  useEffect(() => {
    const send = (online: boolean) =>
      void fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ online }),
        keepalive: true,
      }).catch(() => {});
    const onVisible = () => send(!document.hidden);
    const onLeave = () => send(false);
    if (!document.hidden) send(true);
    const timer = setInterval(() => { if (!document.hidden) send(true); }, 20_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onLeave);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onLeave);
    };
  }, []);
  return null;
}
