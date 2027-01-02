import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getDuo, type Pair } from '@/lib/duo';
import { listUsers } from '@/lib/queries';
import { currentYear } from '@/lib/wrapped';

export const dynamic = 'force-dynamic';

const date = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

export default async function DuoPage({ searchParams }: { searchParams: { u?: string } }) {
  const me = await requireMe('/wrapped/duo');
  if (me.role === 'guest') redirect('/wrapped');
  const users = (await listUsers()).filter((u) => u.id !== me.id);
  const other = users.find((u) => u.id === searchParams.u);
  const year = currentYear();

  if (!other) {
    return (
      <>
        <Header title="Wrapped Duo" back />
        <p className="px-4 py-3 text-sm text-white/60">Pilih teman untuk melihat rekap kalian berdua. Hanya kamu yang melihat halaman ini.</p>
        <ul>
          {users.map((u) => (
            <li key={u.id}>
              <Link href={`/wrapped/duo?u=${u.id}`} className="flex items-center gap-3 px-4 py-2.5 font-bold hover:bg-white/10">
                <Avatar user={u} size={40} />{u.name}
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  }

  const d = await getDuo(me.id, other.id, year);
  const name = other.name.split(' ')[0];
  const rows: [string, Pair][] = [
    ['Pesan pribadi', d.messages],
    ['Komentar di postingan', d.comments],
    ['Story ditonton', d.storyViews],
    ['Instant dibuka', d.instants],
    ['Suka postingan (sepanjang waktu)', d.likes],
  ];
  return (
    <>
      <Header title={`Wrapped Duo ${year}`} back />
      <div className="space-y-3 p-4">
        <section className="rounded-3xl p-6 text-center" style={{ background: 'linear-gradient(160deg,#6a3df0,#7a1f5c 60%,#120212)' }}>
          <div className="flex justify-center -space-x-3"><Avatar user={me} size={64} /><Avatar user={other} size={64} /></div>
          <h1 className="mt-3 text-2xl font-black">Kamu &amp; {name}</h1>
          <p className="mt-4 text-6xl font-black">{d.messages.mine + d.messages.theirs}</p>
          <p className="font-bold">pesan pribadi tahun ini</p>
          {d.peakHour !== null && <p className="mt-3 text-sm text-white/75">Paling sering chat sekitar jam {String(d.peakHour).padStart(2, '0')}.00 WIB</p>}
          {d.friendsSince && <p className="mt-1 text-sm text-white/75">Berteman sejak {date(d.friendsSince)}</p>}
          {d.firstChat && <p className="mt-1 text-sm text-white/75">Chat pertama {date(d.firstChat)}</p>}
        </section>
        {rows.map(([label, p]) => (
          <section key={label} className="rounded-2xl border border-white/10 p-4">
            <h2 className="text-sm font-bold text-white/60">{label}</h2>
            <div className="mt-2 flex justify-between text-lg font-black"><span>Kamu {p.mine}</span><span>{p.theirs} {name}</span></div>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/10">
              <div className="bg-white" style={{ width: `${p.mine + p.theirs ? (p.mine / (p.mine + p.theirs)) * 100 : 0}%` }} />
              <div className="bg-[#a78bfa]" style={{ width: `${p.mine + p.theirs ? (p.theirs / (p.mine + p.theirs)) * 100 : 0}%` }} />
            </div>
          </section>
        ))}
        <Link href="/wrapped/duo" className="btn btn-ghost w-full">Pilih teman lain</Link>
      </div>
    </>
  );
}
