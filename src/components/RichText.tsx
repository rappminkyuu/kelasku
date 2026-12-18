import { AppleEmoji } from './AppleEmoji';

/** Teks dengan @mention dan #tagar ditebalkan seperti di Twitter. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/([@#][\p{L}\p{N}_]+)/gu);
  return (
    <>
      {parts.map((part, i) =>
        /^[@#]/.test(part)
          ? <span key={i} className="font-semibold underline decoration-white/30 underline-offset-2">{part}</span>
          : <AppleEmoji key={i} text={part} />,
      )}
    </>
  );
}