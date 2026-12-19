import Link from 'next/link';

/** Pindah antara Obrolan, Saluran, dan Tongkrongan. */
export function ChatTabs({ active }: { active: 'chat' | 'saluran' | 'tongkrongan' }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? 'page' : undefined}
      className={`relative flex flex-1 justify-center py-3.5 text-[15px] font-bold transition-colors hover:bg-white/5 ${on ? 'text-white' : 'text-white/45'}`}
    >
      <span className="relative">
        {label}
        {on && <span className="absolute -bottom-3.5 left-0 right-0 h-1 rounded-full bg-white" />}
      </span>
    </Link>
  );
  return (
    <nav aria-label="Pesan dan saluran" className="sticky top-14 z-20 flex border-b border-white/10 bg-black/60 backdrop-blur-xl">
      {tab('/chat', 'Obrolan', active === 'chat')}
      {tab('/saluran', 'Saluran', active === 'saluran')}
      {tab('/tongkrongan', 'Tongkrongan', active === 'tongkrongan')}
    </nav>
  );
}
