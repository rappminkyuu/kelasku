'use client';
import { useEffect, useSyncExternalStore } from 'react';

export interface PresenceInfo { online: boolean; lastSeen: number }

/** Status online bersama: satu permintaan dikelompokkan untuk semua avatar yang tampil, diperbarui tiap 15 detik. */
const store = new Map<string, PresenceInfo>();
const wanted = new Map<string, number>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let queued = false;
let hooked = false;

async function refresh() {
  if (typeof document === 'undefined' || document.hidden) return;
  const ids = [...wanted.keys()];
  for (let i = 0; i < ids.length; i += 80) {
    const chunk = ids.slice(i, i + 80);
    const res = await fetch(`/api/presence?ids=${encodeURIComponent(chunk.join(','))}`, { cache: 'no-store' }).catch(() => null);
    if (!res?.ok) continue;
    const { users } = (await res.json()) as { users: Record<string, PresenceInfo> };
    let changed = false;
    for (const [id, p] of Object.entries(users)) {
      const old = store.get(id);
      if (!old || old.online !== p.online || old.lastSeen !== p.lastSeen) { store.set(id, p); changed = true; }
    }
    if (changed) listeners.forEach((l) => l());
  }
}

function schedule() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => { queued = false; void refresh(); });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** Status online / terakhir dilihat satu akun; null selagi belum dimuat. */
export function usePresence(id: string | null | undefined): PresenceInfo | null {
  useEffect(() => {
    if (!id) return;
    wanted.set(id, (wanted.get(id) ?? 0) + 1);
    if (!timer) timer = setInterval(() => void refresh(), 15_000);
    if (!hooked) { hooked = true; document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); }); }
    schedule();
    return () => {
      const n = (wanted.get(id) ?? 1) - 1;
      if (n <= 0) wanted.delete(id); else wanted.set(id, n);
      if (!wanted.size && timer) { clearInterval(timer); timer = undefined; }
    };
  }, [id]);
  return useSyncExternalStore(subscribe, () => (id ? store.get(id) ?? null : null), () => null);
}
