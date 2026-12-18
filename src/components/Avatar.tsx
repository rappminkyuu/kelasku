import { UserRound } from 'lucide-react';
import { mediaUrl } from '@/lib/media';

export function Avatar({
  user, size = 40,
}: { user: { name: string; avatar: string | null; role?: string }; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (user.avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mediaUrl(user.avatar)} alt="" style={style} className="shrink-0 rounded-full bg-white/10 object-cover" />;
  }
  return (
    <div style={style} className="grid shrink-0 place-items-center rounded-full bg-white/15 font-bold">
      {user.role === 'guest' ? <UserRound size={size * 0.55} /> : user.name.charAt(0).toUpperCase()}
    </div>
  );
}
