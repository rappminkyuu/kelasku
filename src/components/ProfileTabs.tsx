'use client';
import { Camera, Clapperboard, Heart, LayoutList, Play, Repeat2, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FilmView } from '@/lib/films';
import { shrinkImage } from '@/lib/image';
import type { PostView, RepostEntry } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { CommentItem } from './CommentItem';
import { FilmList } from './FilmCard';
import { LogoutButton } from './LogoutButton';
import { PostCard } from './PostCard';
import { TabBar } from './TabBar';
import { mediaUrl } from '@/lib/media';

type Tab = 'posts' | 'reels' | 'reposts' | 'films' | 'settings';
type Msg = { ok: boolean; text: string } | null;

const Notice = ({ msg }: { msg: Msg }) =>
  msg ? <p className={`text-sm ${msg.ok ? 'text-white/70' : 'text-red-400'}`} role="status">{msg.text}</p> : null;

export function ProfileTabs({
  user, posts, reposts, films, own, initialTab = 'posts',
}: { user: PublicUser; posts: PostView[]; reposts: RepostEntry[]; films: FilmView[]; own: boolean; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  // Reels = video yang dia posting + video orang lain yang dia posting ulang, terbaru dulu.
  const reels = [
    ...posts.filter((p) => p.media?.type === 'video').map((p) => ({ post: p, reposted: false, at: p.createdAt })),
    ...reposts.flatMap((r) => (r.kind === 'post' && r.post.media?.type === 'video' ? [{ post: r.post, reposted: true, at: r.at }] : [])),
  ]
    .filter((e, i, all) => all.findIndex((x) => x.post.id === e.post.id) === i)
    .sort((a, b) => b.at - a.at);

  const tabs = [
    { key: 'posts' as const, label: 'Postingan', Icon: LayoutList },
    { key: 'reels' as const, label: 'Reels', Icon: Play },
    { key: 'reposts' as const, label: 'Posting ulang', Icon: Repeat2 },
    { key: 'films' as const, label: 'Film favorit', Icon: Clapperboard },
    ...(own ? [{ key: 'settings' as const, label: 'Pengaturan', Icon: Settings }] : []),
  ];
  const who = own ? 'Kamu' : user.name;

  return (
    <>
      <TabBar<Tab> tabs={tabs} value={tab} onChange={setTab} iconOnly className="sticky top-14 z-20 bg-black/60 backdrop-blur-xl" />

      {tab === 'posts' && (
        posts.length
          ? posts.map((p) => <PostCard key={p.id} post={p} />)
          : <Empty text={own ? 'Kamu belum posting apa-apa. Tap Posting di bawah untuk mulai.' : `${user.name} belum posting apa-apa.`} />
      )}

      {tab === 'reels' && (
        reels.length
          ? (
            <div className="grid grid-cols-3 gap-0.5 p-0.5">
              {reels.map(({ post, reposted }) => (
                <Link key={post.id} href={`/reels?v=${post.id}`} aria-label={`Buka reel ${post.author.name}`} className="relative block aspect-[9/16] overflow-hidden bg-white/5">
                  <video src={`${mediaUrl(post.media!.file)}#t=0.1`} muted playsInline preload="metadata" className="pointer-events-none h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
                  {reposted && <Repeat2 size={16} strokeWidth={2.6} className="absolute right-1.5 top-1.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]" aria-label="Posting ulang" />}
                  <span className="absolute bottom-1.5 left-2 flex items-center gap-1 text-[12px] font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                    <Heart size={13} fill="white" strokeWidth={0} /> {post.likeCount}
                  </span>
                </Link>
              ))}
            </div>
          )
          : (
            <Empty
              text={own ? 'Belum ada Reels kamu.' : `${user.name} belum punya Reels.`}
              hint={own ? 'Video yang kamu posting atau posting ulang dari Reels muncul di sini.' : undefined}
            />
          )
      )}

      {tab === 'reposts' && (
        reposts.length
          ? reposts.map((r) => (
              <div key={r.id}>
                <p className="flex items-center gap-2 px-4 pt-3 text-[13px] font-semibold text-white/50">
                  <Repeat2 size={15} /> {who} memposting ulang
                </p>
                {r.kind === 'post'
                  ? <PostCard post={r.post} />
                  : <CommentItem c={r.comment} standalone />}
              </div>
            ))
          : (
            <Empty
              icon
              text={own ? 'Belum ada yang kamu posting ulang.' : `${user.name} belum memposting ulang apa-apa.`}
              hint={own ? 'Tap ikon panah berputar di postingan atau balasan untuk menaruhnya di sini.' : undefined}
            />
          )
      )}

      {tab === 'films' && (
        films.length
          ? <FilmList films={films} label={`${who} memfavoritkan film`} />
          : (
            <div className="flex flex-col items-center px-8 py-16 text-center text-white/50">
              <Clapperboard size={30} className="mb-3" />
              <p className="font-semibold text-white/70">{own ? 'Belum ada film favoritmu.' : `${user.name} belum punya film favorit.`}</p>
              {own && <p className="mt-1 text-sm">Buka halaman Film, lalu tap Jadikan favorit di poster yang kamu suka.</p>}
            </div>
          )
      )}

      {tab === 'settings' && own && (
        <div className="divide-y divide-white/10">
          <section>
            <h2 className="px-4 pt-4 text-lg font-extrabold">Edit profil</h2>
            <EditProfile me={user} />
          </section>
          <section>
            <h2 className="px-4 pt-4 text-lg font-extrabold">Ubah PIN</h2>
            <ChangePin />
          </section>
          <div className="flex justify-center px-4 py-8"><LogoutButton /></div>
        </div>
      )}
    </>
  );
}

function Empty({ text, hint, icon = false }: { text: string; hint?: string; icon?: boolean }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center text-white/50">
      {icon && <Repeat2 size={30} className="mb-3" />}
      <p className="font-semibold text-white/70">{text}</p>
      {hint && <p className="mt-1 text-sm">{hint}</p>}
    </div>
  );
}

function usePreview(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

function EditProfile({ me }: { me: PublicUser }) {
  const router = useRouter();
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(me.name);
  const [bio, setBio] = useState(me.bio);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeCover, setRemoveCover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const avatarPreview = usePreview(avatarFile);
  const coverPreview = usePreview(coverFile);

  const coverSrc = removeCover ? null : coverPreview ?? (me.cover ? mediaUrl(me.cover) : null);
  const hasAvatar = !removeAvatar && (avatarPreview || me.avatar);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const form = new FormData();
    form.set('name', name);
    form.set('bio', bio);
    if (avatarFile) form.set('avatar', await shrinkImage(avatarFile, 640));
    if (coverFile) form.set('cover', await shrinkImage(coverFile, 1600));
    if (removeAvatar) form.set('removeAvatar', '1');
    if (removeCover) form.set('removeCover', '1');
    const res = await fetch('/api/profile', { method: 'PATCH', body: form });
    setBusy(false);
    if (res.ok) {
      setAvatarFile(null); setCoverFile(null);
      setRemoveAvatar(false); setRemoveCover(false);
      setMsg({ ok: true, text: 'Profil disimpan.' });
      router.refresh();
    } else {
      setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? 'Gagal menyimpan' });
    }
  }

  const round = 'grid h-10 w-10 place-items-center rounded-full bg-black/60 backdrop-blur transition hover:bg-black/80';

  return (
    <form onSubmit={submit} className="pb-4">
      <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => { setCoverFile(e.target.files?.[0] ?? null); setRemoveCover(false); e.target.value = ''; }} />
      <input ref={avatarInput} type="file" accept="image/*" hidden onChange={(e) => { setAvatarFile(e.target.files?.[0] ?? null); setRemoveAvatar(false); e.target.value = ''; }} />

      <div className="relative mt-3 aspect-[3/1] w-full overflow-hidden bg-gradient-to-br from-white/20 via-white/5 to-transparent">
        {coverSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverSrc} alt="Pratinjau sampul" className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/30">
          <button type="button" onClick={() => coverInput.current?.click()} aria-label="Ganti foto sampul" title="Ganti foto sampul" className={round}><Camera size={18} /></button>
          {coverSrc && (
            <button type="button" onClick={() => { setCoverFile(null); setRemoveCover(true); }} aria-label="Hapus foto sampul" title="Hapus foto sampul" className={round}><X size={18} /></button>
          )}
        </div>
      </div>

      <div className="px-4">
        <div className="-mt-10 flex items-end gap-3">
          <div className="relative rounded-full border-4 border-black">
            {avatarPreview && !removeAvatar
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={avatarPreview} alt="Pratinjau foto profil" className="h-20 w-20 rounded-full object-cover" />
              : <Avatar user={{ name, avatar: removeAvatar ? null : me.avatar }} size={80} />}
            <button type="button" onClick={() => avatarInput.current?.click()} aria-label="Ganti foto profil" title="Ganti foto profil" className="absolute inset-0 grid place-items-center rounded-full bg-black/45 transition hover:bg-black/60">
              <Camera size={20} />
            </button>
          </div>
          {hasAvatar && (
            <button type="button" onClick={() => { setAvatarFile(null); setRemoveAvatar(true); }} className="mb-1 text-sm font-semibold text-white/60 hover:text-red-400">
              Hapus foto profil
            </button>
          )}
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm text-white/60">Nama</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-white/60">Bio</span>
            <textarea className="input resize-none" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} />
          </label>
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
            <Notice msg={msg} />
          </div>
        </div>
      </div>
    </form>
  );
}

function ChangePin() {
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (newPin.length < 4) return setMsg({ ok: false, text: 'PIN baru minimal 4 angka.' });
    if (newPin !== again) return setMsg({ ok: false, text: 'Konfirmasi PIN tidak sama.' });
    setBusy(true);
    const res = await fetch('/api/profile/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPin, newPin }),
    });
    setBusy(false);
    if (res.ok) {
      setOldPin(''); setNewPin(''); setAgain('');
      setMsg({ ok: true, text: 'PIN berhasil diubah. Pakai PIN baru saat login berikutnya.' });
    } else {
      setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? 'Gagal mengubah PIN' });
    }
  }

  const field = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <label className="block">
      <span className="mb-1 block text-sm text-white/60">{label}</span>
      <input className="input tracking-[0.4em]" type="password" inputMode="numeric" autoComplete={auto} value={value} onChange={(e) => set(digits(e.target.value))} maxLength={8} required />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-4 p-4">
      <p className="text-sm text-white/60">PIN terdiri dari 4–8 angka. Admin tidak bisa melihat PIN-mu, hanya bisa meresetnya.</p>
      {field('PIN lama', oldPin, setOldPin, 'current-password')}
      {field('PIN baru', newPin, setNewPin, 'new-password')}
      {field('Ulangi PIN baru', again, setAgain, 'new-password')}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={busy || !oldPin || !newPin || !again}>{busy ? 'Menyimpan…' : 'Ubah PIN'}</button>
        <Notice msg={msg} />
      </div>
    </form>
  );
}