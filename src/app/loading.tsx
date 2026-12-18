// Tampil seketika saat pindah halaman, selagi data halaman baru diambil dari server.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Memuat" className="animate-pulse">
      <div className="fixed inset-x-0 top-0 z-[250] h-0.5 overflow-hidden bg-white/10">
        <div className="h-full w-1/3 animate-[loadbar_1s_ease-in-out_infinite] bg-white" />
      </div>
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <div className="h-10 w-10 rounded-full bg-white/10" />
        <div className="h-4 w-32 rounded bg-white/10" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 border-b border-white/10 px-4 py-4">
          <div className="h-10 w-10 shrink-0 rounded-full bg-white/10" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-3.5 w-1/3 rounded bg-white/10" />
            <div className="h-3.5 w-full rounded bg-white/10" />
            <div className="h-3.5 w-2/3 rounded bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  );
}