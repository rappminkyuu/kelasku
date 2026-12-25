'use client';
import { UserRound, VenetianMask } from 'lucide-react';
import { mediaUrl } from '@/lib/media';
import { FrameImage, useFrame } from './Frames';

type Props = { user: { name: string; avatar: string | null; role?: string; secret?: boolean }; size?: number };

export function Avatar(props: Props) {
  const frame = useFrame(props.user);
  if (!frame) return <Photo {...props} />;
  return (
    <span className="relative inline-block shrink-0 align-top" style={{ width: props.size ?? 40, height: props.size ?? 40 }}>
      <Photo {...props} />
      <FrameImage src={frame} />
    </span>
  );
}

function Photo({ user, size = 40 }: Props) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (user.secret) {
    // Identitas Rahasia: topeng dengan warna tetap per nama samaran.
    const hue = ([...user.name].reduce((a, c) => a + c.charCodeAt(0), 0) * 47) % 360;
    return (
      <div style={{ ...style, background: `hsl(${hue} 38% 26%)` }} className="grid shrink-0 place-items-center rounded-full text-white/90">
        <VenetianMask size={size * 0.56} />
      </div>
    );
  }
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
