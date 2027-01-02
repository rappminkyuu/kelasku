'use client';
import { History, Pause, Play, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { GraphData } from '@/lib/graph';
import { SocialGraph } from './SocialGraph';

const STEPS = 60;

/** Putar ulang jaringan pertemanan dari follow pertama sampai sekarang. */
export function GraphReplay({ data, meId }: { data: GraphData; meId: string }) {
  const [step, setStep] = useState<number | null>(null); // null = tampilan sekarang
  const [playing, setPlaying] = useState(false);
  const [first, last] = useMemo(() => [Math.min(...data.times), Math.max(...data.times)], [data]);
  const at = step === null ? null : first + ((last - first) * step) / STEPS;
  const shown = useMemo(
    () => (at === null ? data : { ...data, follows: data.follows.filter((_, i) => data.times[i] <= at) }),
    // Dihitung per langkah, bukan per milidetik.
    [data, step], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => Math.min(STEPS, (s ?? 0) + 1)), 250);
    return () => clearInterval(t);
  }, [playing]);
  useEffect(() => { if (step === STEPS) setPlaying(false); }, [step]);

  const control = !data.times.length ? null : step === null ? (
    <button onClick={() => { setStep(0); setPlaying(true); }} className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-4 py-2 text-sm font-bold">
      <History size={16} /> Putar ulang
    </button>
  ) : (
    <div className="pointer-events-auto rounded-2xl border border-white/15 bg-neutral-900 p-3">
      <div className="flex items-center gap-3">
        <button onClick={() => { if (step === STEPS) setStep(0); setPlaying((p) => !p); }} aria-label={playing ? 'Jeda' : 'Putar'} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-black">
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <input type="range" min={0} max={STEPS} value={step} onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }} aria-label="Garis waktu" className="min-w-0 flex-1 accent-white" />
        <button onClick={() => { setPlaying(false); setStep(null); }} aria-label="Tutup putar ulang" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10"><X size={17} /></button>
      </div>
      <p className="mt-1 text-center text-[12px] text-white/60">
        {new Date(at!).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })} · {shown.follows.length} follow
      </p>
    </div>
  );

  return <SocialGraph data={shown} meId={meId} control={control} />;
}
