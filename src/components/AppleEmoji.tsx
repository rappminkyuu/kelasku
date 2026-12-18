'use client';
import { useState } from 'react';

// Gambar emoji gaya Apple (iPhone) dari CDN, supaya tampilannya sama di Android, Windows, dan iPhone.
const CDN = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/';
const emojiRe = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/u;

const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

const codes = (s: string, keepFe0f: boolean) =>
  Array.from(s)
    .map((c) => c.codePointAt(0)!)
    .filter((c) => keepFe0f || c !== 0xfe0f)
    .map((c) => c.toString(16))
    .join('-');

function One({ char }: { char: string }) {
  const [step, setStep] = useState(0); // 0: dengan FE0F, 1: tanpa FE0F, 2: pakai emoji bawaan perangkat
  if (step >= 2) return <>{char}</>;
  return (
    <img
      src={`${CDN}${codes(char, step === 0)}.png`}
      alt={char}
      draggable={false}
      loading="lazy"
      onError={() => setStep((s) => s + 1)}
      style={{ pointerEvents: 'none', userSelect: 'none', WebkitTouchCallout: 'none', display: 'inline-block', width: '1.25em', height: '1.25em', verticalAlign: '-0.3em', margin: '0 0.04em' }}
    />
  );
}

/** Ganti semua emoji di dalam teks dengan gambar emoji Apple. */
export function AppleEmoji({ text }: { text: string }) {
  if (!seg || !emojiRe.test(text)) return <>{text}</>;
  return (
    <>
      {Array.from(seg.segment(text), (s, i) => (emojiRe.test(s.segment) ? <One key={i} char={s.segment} /> : s.segment))}
    </>
  );
}