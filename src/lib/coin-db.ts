import { bundleId, COIN, SHOP, THEMES } from './coins';
import { sql } from './db';
import { ensureEvents } from './event-db';
import { once } from './once';

let ready: Promise<void> | null = null;
export function ensureCoins(): Promise<void> {
  return (ready ??= once('coins-1', async () => {
    // Buku kas koin. `key` unik per pengguna supaya hadiah yang sama tidak bisa dobel.
    await sql`create table if not exists coin_ledger (
      user_id text not null references users(id) on delete cascade,
      key text not null, ref text, amount int not null, created_at bigint not null,
      primary key (user_id, key))`;
    await sql`create index if not exists coin_ledger_ref on coin_ledger (ref)`;
    await sql`alter table coin_ledger enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}

export async function coinBalance(userId: string): Promise<number> {
  await ensureCoins();
  const [r] = await sql`select coalesce(sum(amount), 0)::int as n from coin_ledger where user_id = ${userId}`;
  return r.n;
}

export async function awardPost(userId: string, postId: string, amount: number) {
  if (amount <= 0) return;
  await ensureCoins();
  await sql`insert into coin_ledger (user_id, key, ref, amount, created_at)
    values (${userId}, ${`post:${postId}`}, ${postId}, ${amount}, ${Date.now()}) on conflict do nothing`;
}

/**
 * Bonus suka untuk reels. Sekali per penyuka per reels (suka-batal-suka tidak menambah),
 * suka sendiri tidak dihitung, dan hanya untuk reels yang diposting sejak ada koin.
 */
export async function awardLike(postId: string, likerId: string) {
  await ensureCoins();
  await sql`insert into coin_ledger (user_id, key, ref, amount, created_at)
    select p.author_id, ${`like:${postId}:${likerId}`}, p.id, ${COIN.like}::int, ${Date.now()}::bigint
    from posts p
    where p.id = ${postId} and p.author_id <> ${likerId} and p.space = 'feed' and p.media_type = 'video'
      and exists (select 1 from coin_ledger l where l.user_id = p.author_id and l.key = ${`post:${postId}`})
    on conflict do nothing`;
}

/** Postingan dihapus pemiliknya/admin: koin dari postingan itu ditarik (anti posting-hapus-posting). */
export async function revokePost(postId: string) {
  await ensureCoins();
  await sql`delete from coin_ledger where ref = ${postId}`;
}

/** Id barang toko yang sudah dimiliki. Kepemilikan disimpan bersama hadiah event (event_claims). */
export async function ownedItems(userId: string): Promise<string[]> {
  await ensureEvents();
  const rows = await sql`select event_id from event_claims where user_id = ${userId}`;
  return rows.map((r) => r.eventId as string).filter((id) => SHOP.some((s) => s.id === id));
}

export async function buy(userId: string, itemId: string): Promise<{ error: string } | { balance: number }> {
  // Paket = semua barang dalam tema yang belum dimiliki.
  const bundle = THEMES.find((t) => bundleId(t) === itemId);
  const items = bundle ? bundle.items : SHOP.filter((s) => s.id === itemId);
  if (!items.length) return { error: 'Barang tidak ditemukan' };
  await Promise.all([ensureCoins(), ensureEvents()]);
  return sql.begin(async (tx) => {
    // Kunci per pengguna: dua klik bersamaan tidak bisa membelanjakan koin yang sama.
    await tx`select pg_advisory_xact_lock(hashtext(${`coin:${userId}`}))`;
    const owned = await tx`select event_id from event_claims where user_id = ${userId}`;
    const missing = items.filter((i) => !owned.some((o) => o.eventId === i.id));
    if (!missing.length) return { error: 'Sudah kamu miliki' };
    const price = missing.reduce((a, i) => a + i.price, 0);
    const [r] = await tx`select coalesce(sum(amount), 0)::int as n from coin_ledger where user_id = ${userId}`;
    if (r.n < price) return { error: `Koin kurang ${price - r.n}` };
    for (const i of missing) {
      await tx`insert into event_claims (event_id, user_id) values (${i.id}, ${userId})`;
      await tx`insert into coin_ledger (user_id, key, amount, created_at)
        values (${userId}, ${`buy:${i.id}`}, ${-i.price}, ${Date.now()})`;
    }
    return { balance: r.n - price };
  });
}
