export function VerifiedBadge({ size = 18 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/verified.png"
      alt="Admin terverifikasi"
      title="Admin kelas"
      style={{ height: size, width: 'auto' }}
      className="inline-block shrink-0 select-none"
      draggable={false}
    />
  );
}
