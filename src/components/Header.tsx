import type { ReactNode } from 'react';
import { BackButton } from './BackButton';
import { VerifiedBadge } from './VerifiedBadge';

export function Header({
  title, back = false, right, badge = false,
}: { title: string; back?: boolean; right?: ReactNode; badge?: boolean }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-black/60 px-4 backdrop-blur-xl">
      {back && <BackButton />}
      <h1 className="flex min-w-0 flex-1 items-center gap-1.5 text-xl font-extrabold">
        <span className="truncate">{title}</span>
        {badge && <VerifiedBadge size={20} />}
      </h1>
      {right}
    </header>
  );
}
