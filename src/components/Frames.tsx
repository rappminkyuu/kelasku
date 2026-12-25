'use client';
import { createContext, useContext } from 'react';

const Frames = createContext<Record<string, string>>({});

export function FrameProvider({ frames, children }: { frames: Record<string, string>; children: React.ReactNode }) {
  return <Frames.Provider value={frames}>{children}</Frames.Provider>;
}

/** Border user, dicari dari file foto profilnya (atau nama kalau belum punya foto). Identitas rahasia tidak diberi border. */
export function useFrame(user: { name: string; avatar: string | null; secret?: boolean }) {
  const frames = useContext(Frames);
  return user.secret ? undefined : frames[user.avatar ?? `nama:${user.name}`];
}

export function FrameImage({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="pointer-events-none absolute left-[-18%] top-[-18%] h-[136%] w-[136%] max-w-none" />;
}
