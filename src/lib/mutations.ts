import { randomUUID } from 'crypto';
import { sql } from './db';

export async function toggleRepost(kind: 'post' | 'comment', targetId: string, userId: string) {
  const exists = kind === 'post'
    ? await sql`select 1 from posts where id = ${targetId}`
    : await sql`select 1 from comments where id = ${targetId}`;
  if (!exists.length) return null;
  const now = Date.now();
  if (kind === 'post') {
    const del = await sql`delete from reposts where user_id = ${userId} and post_id = ${targetId} returning id`;
    if (!del.length) await sql`insert into reposts (id, user_id, post_id, created_at) values (${randomUUID()}, ${userId}, ${targetId}, ${now}) on conflict do nothing`;
    const [c] = await sql`select count(*)::int as n from reposts where post_id = ${targetId}`;
    return { reposted: !del.length, count: c.n as number };
  }
  const del = await sql`delete from reposts where user_id = ${userId} and comment_id = ${targetId} returning id`;
  if (!del.length) await sql`insert into reposts (id, user_id, comment_id, created_at) values (${randomUUID()}, ${userId}, ${targetId}, ${now}) on conflict do nothing`;
  const [c] = await sql`select count(*)::int as n from reposts where comment_id = ${targetId}`;
  return { reposted: !del.length, count: c.n as number };
}

/** Hapus akun beserta semua jejaknya. Mengembalikan daftar file R2 yang harus dihapus. */
export async function deleteUser(id: string): Promise<string[] | null> {
  return sql.begin(async (tx) => {
    const [u] = await tx`select avatar, cover from users where id = ${id}`;
    if (!u) return null;
    const files: (string | null)[] = [u.avatar, u.cover];
    const pm = await tx`select media_file from posts where author_id = ${id} and media_file is not null`;
    files.push(...pm.map((r) => r.mediaFile as string));
    const fm = await tx`select poster_file from films where author_id = ${id}`;
    files.push(...fm.map((r) => r.posterFile as string));

    // Pesan pribadi dihapus total; grup yang tinggal dia sendiri juga.
    const dead = await tx`
      select c.id from chats c
      where exists (select 1 from chat_members m where m.chat_id = c.id and m.user_id = ${id})
        and (c.kind = 'dm' or not exists (select 1 from chat_members m where m.chat_id = c.id and m.user_id <> ${id}))`;
    if (dead.length) {
      const ids = dead.map((r) => r.id as string);
      const mm = await tx`select media_file from messages where chat_id in ${tx(ids)} and media_file is not null`;
      files.push(...mm.map((r) => r.mediaFile as string));
      await tx`delete from chats where id in ${tx(ids)}`;
    }
    // Saluran: admin terakhir yang pergi -> pengikut tertua naik jadi admin; kalau tak ada pengikut, saluran dihapus.
    const adminOf = await tx`select channel_id from channel_members where user_id = ${id} and role = 'admin'`;
    for (const { channelId } of adminOf) {
      const [other] = await tx`select 1 from channel_members where channel_id = ${channelId} and role = 'admin' and user_id <> ${id}`;
      if (other) continue;
      const [next] = await tx`select user_id from channel_members where channel_id = ${channelId} and user_id <> ${id} order by joined_at limit 1`;
      if (next) {
        await tx`update channel_members set role = 'admin' where channel_id = ${channelId} and user_id = ${next.userId}`;
      } else {
        const cm = await tx`select media_file from channel_messages where channel_id = ${channelId} and media_file is not null`;
        files.push(...cm.map((r) => r.mediaFile as string));
        await tx`delete from channels where id = ${channelId}`;
      }
    }
    // Grup lain: pindahkan kepemilikan ke anggota paling lama.
    const owned = await tx`select id from chats where kind = 'group' and creator_id = ${id}`;
    for (const c of owned) {
      const [next] = await tx`select user_id from chat_members where chat_id = ${c.id} and user_id <> ${id} order by joined_at limit 1`;
      if (next) await tx`update chats set creator_id = ${next.userId} where id = ${c.id}`;
    }

    await tx`delete from comments where author_id = ${id}`;
    await tx`delete from film_comments where author_id = ${id}`;
    await tx`delete from post_likes where user_id = ${id}`;
    await tx`delete from comment_likes where user_id = ${id}`;
    await tx`delete from users where id = ${id}`;
    return files.filter((f): f is string => !!f);
  });
}
