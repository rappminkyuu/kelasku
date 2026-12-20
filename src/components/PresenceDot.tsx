'use client';
import { lastSeenLabel } from '@/lib/format';
import { usePresence } from '@/lib/presenceClient';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

/** Titik hijau "online" di pojok kanan bawah induk yang `relative`. */
export function OnlineDot({ userId, size = 12, className = '' }: { userId: string; size?: number; className?: string }) {
  const p = usePresence(userId);
  if (!p?.online) return null;
  return (
    <span
      role="img"
      aria-label="online"
      style={{ width: size, height: size }}
      className={`absolute bottom-0 right-0 rounded-full border-2 border-black bg-green-400 ${className}`}
    />
  );
}

/** Avatar + titik hijau kalau sedang online. */
export function PresenceAvatar({ user, size = 44 }: { user: PublicUser; size?: number }) {
  return (
    <span className="relative inline-block shrink-0 leading-none" style={{ width: size, height: size }}>
      <Avatar user={user} size={size} />
      <OnlineDot userId={user.id} size={Math.max(10, Math.round(size * 0.27))} />
    </span>
  );
}

/** "online" (hijau) atau "terakhir dilihat hari ini 10.45", seperti WhatsApp. Kosong kalau belum pernah terlihat. */
export function PresenceText({ userId, className = '' }: { userId: string; className?: string }) {
  const p = usePresence(userId);
  if (!p) return null;
  if (p.online) return <span className={`font-semibold text-green-400 ${className}`}>online</span>;
  if (!p.lastSeen) return null;
  return <span className={`text-white/45 ${className}`} suppressHydrationWarning>{lastSeenLabel(p.lastSeen)}</span>;
}
