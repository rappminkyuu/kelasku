'use client';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface FlyHandle { fly: (emojis: string[]) => void }
interface Bit { key: number; emoji: string; left: number; delay: number; dur: number; size: number; drift: number }

/** Emoji yang beterbangan dari bawah ke atas layar. */
export const FlyingReactions = forwardRef<FlyHandle>(function FlyingReactions(_, ref) {
  const [bits, setBits] = useState<Bit[]>([]);
  const n = useRef(0);
  useImperativeHandle(ref, () => ({
    fly(emojis) {
      if (!emojis.length) return;
      // Tiap reaksi jadi beberapa emoji; dibatasi supaya HP tidak berat.
      const each = Math.max(1, Math.min(7, Math.floor(60 / emojis.length)));
      const more = emojis.slice(0, 60).flatMap((emoji) =>
        Array.from({ length: each }, (): Bit => ({
          key: ++n.current, emoji,
          left: 4 + Math.random() * 84, delay: Math.random() * 0.9, dur: 2.2 + Math.random() * 1.6,
          size: 26 + Math.random() * 26, drift: Math.random() * 120 - 60,
        })));
      setBits((b) => [...b, ...more].slice(-120));
    },
  }), []);

  if (!bits.length) return null;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {bits.map((b) => (
        <span
          key={b.key}
          className="instant-fly absolute bottom-0"
          style={{ left: `${b.left}%`, fontSize: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, '--drift': `${b.drift}px` } as React.CSSProperties}
          onAnimationEnd={() => setBits((l) => l.filter((x) => x.key !== b.key))}
        >
          {b.emoji}
        </span>
      ))}
    </div>,
    document.body,
  );
});
