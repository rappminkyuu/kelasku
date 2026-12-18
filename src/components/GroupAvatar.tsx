import { Users } from 'lucide-react';
import { mediaUrl } from '@/lib/media';

export function GroupAvatar({ size = 44, avatar }: { size?: number; avatar?: string | null }) {
  if (avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mediaUrl(avatar)} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white/10 object-cover" />;
  }
  return (
    <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-white/25 to-white/10">
      <Users size={size * 0.46} />
    </div>
  );
}
