'use client';
import { useEffect, useRef } from 'react';
import { letterBox, letterTemplate, shortName } from '@/lib/letterTemplates';
import './letter.css';

/**
 * Selembar surat: gambar kertas + tulisan yang duduk tepat di atas garisnya.
 * `onFit` (opsional) dipanggil dengan true/false: apakah seluruh isi surat muat di kertas ini.
 */
export function Letter({
  templateId, to, from, body, onFit, className = '',
}: { templateId: string; to: string; from: string; body: string; onFit?: (fits: boolean) => void; className?: string }) {
  const t = letterTemplate(templateId);
  const b = letterBox(t);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!onFit || !el) return;
    const check = () => onFit(el.scrollHeight <= el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    document.fonts?.ready.then(check).catch(() => {});
    return () => ro.disconnect();
  }, [onFit, to, from, body, t.id]);

  return (
    <div className={`letter ${className}`} style={{ aspectRatio: `${t.w} / ${t.h}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={t.file} alt="" draggable={false} className="letter-bg" />
      <div
        ref={ref}
        className="letter-text"
        style={{ left: b.left, width: b.width, top: b.top, height: b.height, fontSize: b.fontSize, lineHeight: b.lineHeight, color: t.ink, ['--lh' as string]: b.lineHeight }}
      >
        <p>Untuk {shortName(to)},</p>
        <p>{body}</p>
        <p className="letter-sign">Dari {shortName(from)}</p>
      </div>
    </div>
  );
}
