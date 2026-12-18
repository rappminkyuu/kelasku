'use client';
import { Reply } from 'lucide-react';
import { useRef, useState } from 'react';

const TRIGGER = 56; // piksel geser ke kanan supaya dihitung "balas"
const HOLD_MS = 450;

/**
 * Pembungkus pesan: geser ke kanan = balas, tahan lama (atau klik kanan di komputer) = buka menu.
 * Geser vertikal tetap menggulir daftar pesan seperti biasa.
 */
export function SwipeReply({
  disabled, onReply, onMenu, children,
}: { disabled?: boolean; onReply: () => void; onMenu: () => void; children: React.ReactNode }) {
  const [dx, setDx] = useState(0);
  const dxRef = useRef(0);
  const st = useRef<{ x: number; y: number; swiping: boolean; held: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);

  const stop = () => {
    if (st.current?.timer) clearTimeout(st.current.timer);
    st.current = null;
    dxRef.current = 0;
    setDx(0);
  };

  function down(e: React.PointerEvent) {
    if (disabled || e.pointerType === 'mouse') return; // komputer: klik kanan / tombol di samping pesan
    const s = { x: e.clientX, y: e.clientY, swiping: false, held: false } as NonNullable<typeof st.current>;
    s.timer = setTimeout(() => {
      if (st.current === s && !s.swiping) {
        s.held = true;
        navigator.vibrate?.(15);
        onMenu();
      }
    }, HOLD_MS);
    st.current = s;
  }

  function move(e: React.PointerEvent) {
    const s = st.current;
    if (!s || s.held) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (!s.swiping) {
      if (Math.abs(my) > 10 || mx < -10) return stop(); // menggulir atau geser ke kiri: bukan gestur balas
      if (mx > 10 && mx > Math.abs(my)) {
        s.swiping = true;
        if (s.timer) clearTimeout(s.timer);
      } else {
        return;
      }
    }
    dxRef.current = Math.min(mx, TRIGGER + 16);
    setDx(dxRef.current);
  }

  function up() {
    const fire = !!st.current?.swiping && dxRef.current >= TRIGGER;
    stop();
    if (fire) {
      navigator.vibrate?.(10);
      onReply();
    }
  }

  return (
    <div
      className="group relative touch-pan-y select-none [-webkit-touch-callout:none]"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={stop}
      onContextMenu={(e) => { if (disabled) return; e.preventDefault(); onMenu(); }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/15"
        style={{ opacity: Math.min(dx / TRIGGER, 1), transform: `translateY(-50%) scale(${0.6 + Math.min(dx / TRIGGER, 1) * 0.4})` }}
      >
        <Reply size={16} />
      </div>
      <div style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? 'none' : 'transform .18s ease-out' }}>
        {children}
      </div>
    </div>
  );
}
