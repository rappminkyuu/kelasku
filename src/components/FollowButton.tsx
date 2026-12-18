'use client';
import { Check, UserPlus } from 'lucide-react';
import { useState } from 'react';

export interface FollowState { following: boolean; followers: number }

export function FollowButton({
  userId, following: initial, followsMe = false, size = 'md', onChange,
}: {
  userId: string;
  following: boolean;
  followsMe?: boolean;
  size?: 'md' | 'sm';
  onChange?: (s: FollowState) => void;
}) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    const next = !following;
    setBusy(true);
    setFollowing(next);
    const res = await fetch(`/api/users/${userId}/follow`, { method: 'POST' }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      const data = (await res.json()) as FollowState;
      setFollowing(data.following);
      onChange?.(data);
    } else {
      setFollowing(!next);
    }
  }

  const friends = following && followsMe;
  const label = friends ? 'Teman' : following ? 'Mengikuti' : followsMe ? 'Ikuti balik' : 'Ikuti';
  const pad = size === 'sm' ? '!px-4 !py-1.5 text-[13px]' : '!px-6';
  return (
    <button
      onClick={toggle}
      aria-pressed={following}
      className={`btn ${pad} ${following ? 'btn-ghost' : 'btn-primary'} ${busy ? 'pointer-events-none' : ''}`}
    >
      {following ? <Check size={size === 'sm' ? 14 : 16} /> : <UserPlus size={size === 'sm' ? 14 : 16} />}
      {label}
    </button>
  );
}
