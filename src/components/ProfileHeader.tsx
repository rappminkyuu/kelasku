import { handleOf } from '@/lib/format';
import type { ProfileStats } from '@/lib/social';
import type { PublicUser } from '@/lib/types';
import { AvatarZoom } from './AvatarZoom';
import { OnlineDot, PresenceText } from './PresenceDot';
import { ProfileMenu } from './ProfileMenu';
import { ProfileSocial } from './ProfileSocial';
import { UserName } from './UserName';
import { mediaUrl } from '@/lib/media';

export function ProfileHeader({
  user, stats, own = false, canInteract = true, birth, reward,
}: { user: PublicUser; stats: ProfileStats; own?: boolean; canInteract?: boolean; birth?: string; reward?: { frame: string | null; cover: string | null } }) {
  return (
    <div className="relative border-b border-white/10">
      <div
        className={`${reward?.cover ? 'aspect-[2/1]' : 'aspect-[3/1]'} w-full overflow-hidden bg-gradient-to-br from-white/20 via-white/5 to-transparent`}
        style={{
          maskImage: 'linear-gradient(to bottom, #000 35%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 35%, transparent 100%)',
        }}
      >
        {user.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(user.cover)} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {reward?.cover && <img src={reward.cover} alt="" className="pointer-events-none absolute inset-x-0 top-0 w-full" />}
      {own && <div className={reward?.cover ? 'absolute inset-x-0 top-[min(25vw,144px)]' : 'contents'}><ProfileMenu user={user} /></div>}
      <div className="flex flex-col items-center px-4 pb-5 text-center">
        <div className={`relative ${reward?.cover ? '-mt-9' : '-mt-12'} rounded-full border-4 border-black bg-black`}>
          <AvatarZoom user={user} size={96} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {reward?.frame && <img src={reward.frame} alt="" className="pointer-events-none absolute left-1/2 top-1/2 w-[132px] max-w-none -translate-x-1/2 -translate-y-1/2" />}
          {!own && <OnlineDot userId={user.id} size={22} className="!bottom-0.5 !right-0.5 !border-[3px]" />}
        </div>
        <h2 className={`${reward?.frame ? 'mt-6' : 'mt-3'} max-w-full text-xl font-extrabold leading-tight`}><UserName user={user} badge={22} className="justify-center" /></h2>
        <p className="text-[15px] text-white/50">{handleOf(user)}</p>
        {!own && <PresenceText userId={user.id} className="mt-0.5 text-[13px]" />}
        {birth && <p className="mt-1 text-sm text-white/50">Lahir {birth}</p>}
        <ProfileSocial userId={user.id} stats={stats} own={own} canInteract={canInteract} />
        {user.bio && <p className="mt-4 max-w-sm whitespace-pre-wrap text-[15px]">{user.bio}</p>}
      </div>
    </div>
  );
}
