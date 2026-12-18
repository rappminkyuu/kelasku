import { VerifiedBadge } from './VerifiedBadge';

/** Nama + centang biru kalau admin. */
export function UserName({
  user, className = '', badge = 16,
}: { user: { name: string; role?: string }; className?: string; badge?: number }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 ${className}`}>
      <span className="truncate">{user.name}</span>
      {user.role === 'admin' && <VerifiedBadge size={badge} />}
    </span>
  );
}
