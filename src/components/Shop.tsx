'use client';
import { Coins } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { bundleId, COIN, THEMES, type ShopItem } from '@/lib/coins';
import { confirmBox } from '@/lib/dialog';
import { mediaUrl } from '@/lib/media';
import type { PublicUser } from '@/lib/types';
import { FrameImage } from './Frames';

type Props = { me: PublicUser; balance: number; owned: string[]; equipped: { frame: string | null; cover: string | null } };

const RULES: [string, number][] = [
  ['Posting POTO FUNNY', COIN.funny],
  ['Posting POTO AIB', COIN.aib],
  ['Foto di Beranda', COIN.photo],
  ['Foto di Beranda + lagu', COIN.photo + COIN.song],
  ['Posting reels (video)', COIN.reel],
  ['Tiap suka di reels-mu', COIN.like],
];

export function Shop({ me, balance, owned, equipped }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(url: string, method: string, body: object) {
    setBusy(true); setError('');
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) router.refresh();
    else setError((await res?.json().catch(() => null))?.error ?? 'Gagal, coba lagi');
    setBusy(false);
  }

  async function purchase(item: string, title: string, price: number) {
    if (await confirmBox(`Beli ${title} seharga ${price} koin?`)) await send('/api/shop', 'POST', { item });
  }

  function action(item: ShopItem) {
    if (!owned.includes(item.id)) {
      return (
        <button onClick={() => purchase(item.id, item.title, item.price)} disabled={busy || balance < item.price} className="btn btn-primary w-full !py-2 disabled:opacity-40">
          {balance < item.price ? `Kurang ${item.price - balance}` : 'Beli'}
        </button>
      );
    }
    const slot = item.frame ? 'frame' : 'cover';
    const on = equipped[slot] === item.id;
    return (
      <button onClick={() => send('/api/inventory', 'PUT', { slot, event: on ? null : item.id })} disabled={busy} className="w-full rounded-full border border-white/20 py-2 text-sm font-extrabold">
        {on ? 'Lepas' : 'Pasang'}
      </button>
    );
  }

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
        <Coins size={28} className="text-amber-300" />
        <div>
          <p className="text-sm text-white/60">Koin kamu</p>
          <p className="text-2xl font-extrabold">{balance}</p>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      {THEMES.map((t) => {
        const missing = t.items.filter((i) => !owned.includes(i.id));
        const price = missing.reduce((a, i) => a + i.price, 0);
        return (
          <section key={t.id} className="space-y-2 pt-2">
            <div>
              <h2 className="font-extrabold">{t.title}</h2>
              <p className="text-sm text-white/50">{t.desc}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {t.items.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 rounded-2xl border border-white/10 p-3 text-center">
                  <div className="grid h-32 place-items-center">
                    {item.frame ? (
                      <span className="relative inline-block h-20 w-20">
                        {me.avatar
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={mediaUrl(me.avatar)} alt="" className="h-full w-full rounded-full object-cover" />
                          : <span className="grid h-full w-full place-items-center rounded-full bg-white/15 text-3xl font-bold">{me.name.charAt(0).toUpperCase()}</span>}
                        <FrameImage src={item.frame} />
                      </span>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.cover} alt="" className="w-full" />
                    )}
                  </div>
                  <p className="text-sm font-extrabold">{item.title}</p>
                  <p className="text-sm text-amber-300">{owned.includes(item.id) ? 'Dimiliki' : `${item.price} koin`}</p>
                  {action(item)}
                </div>
              ))}
            </div>
            {t.items.length > 1 && missing.length === t.items.length && (
              <button onClick={() => purchase(bundleId(t), `Paket ${t.title}`, price)} disabled={busy || balance < price} className="btn btn-primary w-full disabled:opacity-40">
                Paket border + sampul · {price} koin
              </button>
            )}
          </section>
        );
      })}

      <div className="rounded-2xl border border-white/10 p-4">
        <p className="mb-2 font-extrabold">Cara dapat koin</p>
        <ul className="space-y-1.5 text-sm">
          {RULES.map(([label, n]) => (
            <li key={label} className="flex justify-between gap-3"><span className="text-white/70">{label}</span><span className="font-bold">+{n}</span></li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-white/50">Koin dihitung untuk postingan baru. Kalau postingannya dihapus, koin dari postingan itu ikut ditarik.</p>
      </div>
    </div>
  );
}
