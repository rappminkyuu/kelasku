'use client';
import { GraduationCap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { clockTime, daysUntil, longDate } from '@/lib/gradFormat';

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Satu kotak waktu: angka meluncur naik setiap berganti nilai. */
function Unit({ label, value, width = 2, ring }: { label: string; value: number; width?: number; ring?: number }) {
  const R = 46;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative flex flex-col items-center">
      <div className="liquid relative grid h-24 w-[72px] place-items-center overflow-hidden rounded-3xl min-[380px]:h-28 min-[380px]:w-20">
        {ring !== undefined && (
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90 opacity-70" aria-hidden>
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" />
            <circle cx="50" cy="50" r={R} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - ring)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
          </svg>
        )}
        <span key={value} className="grad-flip relative text-4xl font-black tabular-nums leading-none min-[380px]:text-5xl">{pad(value, width)}</span>
      </div>
      <span className="mt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/55">{label}</span>
    </div>
  );
}

/** Kertas konfeti untuk hari kelulusan dan sesudahnya. */
function Confetti() {
  const colors = ['#ffd23d', '#ff6a3d', '#ff3d81', '#18b7ff', '#1db954', '#fff'];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          className="grad-confetti"
          style={{
            left: `${(i * 97) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 12) * 0.35}s`,
            animationDuration: `${4 + (i % 5) * 0.8}s`,
            width: 6 + (i % 3) * 3,
            height: 10 + (i % 4) * 3,
          }}
        />
      ))}
    </div>
  );
}

export function GraduationCountdown({ title, gradAt }: { title: string; gradAt: number }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const left = now === null ? null : gradAt - now;
  const over = left !== null && left <= 0;
  const p = left === null ? null : parts(left);
  const sinceDays = now === null ? 0 : -daysUntil(gradAt, now);

  return (
    <section
      aria-label={`Hitung mundur ${title}`}
      className="relative overflow-hidden border-b border-white/10 px-4 pb-8 pt-10 text-center"
      style={{ background: 'radial-gradient(120% 90% at 50% 0%, rgba(255,210,61,.20), rgba(106,61,240,.18) 45%, transparent 75%)' }}
    >
      <style>{`
        @keyframes grad-flip { from { opacity: 0; transform: translateY(-60%) scale(.8) } to { opacity: 1; transform: none } }
        @keyframes grad-float { 0%,100% { transform: translateY(0) rotate(-6deg) } 50% { transform: translateY(-10px) rotate(6deg) } }
        @keyframes grad-glow { 0%,100% { opacity: .45; transform: scale(1) } 50% { opacity: .8; transform: scale(1.18) } }
        @keyframes grad-fall { 0% { transform: translateY(-20px) rotate(0); opacity: 0 } 10% { opacity: 1 } 100% { transform: translateY(520px) rotate(540deg); opacity: 0 } }
        @keyframes grad-pop { 0% { opacity: 0; transform: scale(.7) } 70% { transform: scale(1.06) } 100% { opacity: 1; transform: none } }
        .grad-flip { animation: grad-flip .45s cubic-bezier(.2,.9,.3,1) both }
        .grad-cap { animation: grad-float 3.2s ease-in-out infinite }
        .grad-glow { animation: grad-glow 4s ease-in-out infinite }
        .grad-confetti { position: absolute; top: -20px; border-radius: 2px; animation: grad-fall linear infinite }
        .grad-pop { animation: grad-pop .7s cubic-bezier(.2,.9,.3,1.1) both }
        @media (prefers-reduced-motion: reduce) { .grad-flip, .grad-cap, .grad-glow, .grad-confetti, .grad-pop { animation: none } }
      `}</style>

      {over && <Confetti />}
      <div className="grad-glow pointer-events-none absolute left-1/2 top-4 h-48 w-48 -translate-x-1/2 rounded-full bg-yellow-300/20 blur-3xl" aria-hidden />

      <div className="relative">
        <div className="grad-cap mx-auto grid h-16 w-16 place-items-center rounded-full bg-white text-black shadow-[0_10px_30px_rgba(255,210,61,.35)]">
          <GraduationCap size={34} />
        </div>
        <p className="mt-4 text-sm font-bold uppercase tracking-[0.2em] text-white/60">Hitung mundur</p>
        <h2 className="mt-1 text-3xl font-black leading-tight">{title}</h2>
        <p className="mt-1 text-sm text-white/65">{longDate(gradAt)} · {clockTime(gradAt)} WIB</p>

        {p === null ? (
          <div className="mt-8 h-28" aria-hidden />
        ) : over ? (
          <div className="grad-pop mt-8">
            <p className="text-4xl font-black leading-tight">Selamat, kalian lulus! 🎓</p>
            <p className="mt-2 text-white/70">
              {sinceDays <= 0 ? 'Hari ini hari yang ditunggu-tunggu.' : `Sudah ${sinceDays} hari sejak hari kelulusan.`}
            </p>
          </div>
        ) : (
          <div className="mt-8 flex justify-center gap-2.5 min-[380px]:gap-3" role="timer" aria-live="off">
            <Unit label="Hari" value={p.d} width={p.d >= 100 ? 3 : 2} />
            <Unit label="Jam" value={p.h} />
            <Unit label="Menit" value={p.m} />
            <Unit label="Detik" value={p.s} ring={p.s / 60} />
          </div>
        )}

        {p !== null && !over && (
          <p className="mt-6 text-sm text-white/60">
            {p.d === 0 ? 'Tinggal hitungan jam. Nikmati sisa waktunya bareng-bareng.' : `Tinggal ${p.d} hari lagi. Bikin kenangan sebanyak-banyaknya.`}
          </p>
        )}
      </div>
    </section>
  );
}
