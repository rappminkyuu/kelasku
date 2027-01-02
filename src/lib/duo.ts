/** Wrapped Duo: rekap interaksi antara kamu dan satu teman. Hanya chat pribadi yang dihitung (grup punya Identitas Rahasia). */
import { sql } from './db';
import { ensureExtras } from './extras';
import { ensureGhost } from './ghost';
import { ensureInstants } from './instantsDb';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
const WIB = 7 * 3600_000;

export interface Pair { mine: number; theirs: number }
export interface DuoData {
  messages: Pair;
  /** Jam (WIB) paling sering chat, null kalau belum pernah chat. */
  peakHour: number | null;
  firstChat: number | null;
  friendsSince: number | null;
  comments: Pair;
  /** Sepanjang waktu: suka postingan tidak menyimpan tanggal. */
  likes: Pair;
  storyViews: Pair;
  instants: Pair;
}

/** mine = yang kamu lakukan untuk dia, theirs = yang dia lakukan untukmu. */
export async function getDuo(me: string, other: string, year: number): Promise<DuoData> {
  await Promise.all([ensureExtras(), ensureGhost(), ensureInstants()]);
  const from = Date.UTC(year, 0, 1) - WIB, to = Date.UTC(year + 1, 0, 1) - WIB;
  const dm = sql`
    select m.sender_id, m.created_at from messages m join chats c on c.id = m.chat_id and c.kind = 'dm'
    where not m.system
      and exists(select 1 from chat_members a where a.chat_id = c.id and a.user_id = ${me})
      and exists(select 1 from chat_members b where b.chat_id = c.id and b.user_id = ${other})`;
  const pair = async (q: (a: string, b: string) => PromiseLike<Row[]>): Promise<Pair> => {
    const [x, y] = await Promise.all([q(me, other), q(other, me)]);
    return { mine: Number(x[0]?.n ?? 0), theirs: Number(y[0]?.n ?? 0) };
  };
  const [messages, peak, first, follows, comments, likes, storyViews, instants] = await Promise.all([
    pair((a) => sql<Row[]>`select count(*)::int as n from (${dm}) x where x.sender_id = ${a} and x.created_at >= ${from} and x.created_at < ${to}`),
    sql<Row[]>`select (((x.created_at + ${WIB}::bigint) / 3600000) % 24)::int as h from (${dm}) x
      where x.created_at >= ${from} and x.created_at < ${to} group by 1 order by count(*) desc, 1 limit 1`,
    sql<Row[]>`select min(x.created_at) as t from (${dm}) x`,
    sql<Row[]>`select created_at from follows where (follower_id = ${me} and followee_id = ${other}) or (follower_id = ${other} and followee_id = ${me})`,
    pair((a, b) => sql<Row[]>`select count(*)::int as n from comments c join posts p on p.id = c.post_id
      where c.author_id = ${a} and p.author_id = ${b} and not c.guest and not p.private and not p.hidden and c.created_at >= ${from} and c.created_at < ${to}`),
    pair((a, b) => sql<Row[]>`select count(*)::int as n from post_likes l join posts p on p.id = l.post_id
      where l.user_id = ${a} and p.author_id = ${b} and not p.private and not p.hidden`),
    pair((a, b) => sql<Row[]>`select count(*)::int as n from story_views v join stories s on s.id = v.story_id
      where v.user_id = ${a} and s.author_id = ${b} and not v.ghost and s.deleted_at is null and v.viewed_at >= ${from} and v.viewed_at < ${to}`),
    pair((a, b) => sql<Row[]>`select count(*)::int as n from instant_views v join instants i on i.id = v.instant_id
      where v.user_id = ${a} and i.author_id = ${b} and v.viewed_at >= ${from} and v.viewed_at < ${to}`),
  ]);
  return {
    messages, comments, likes, storyViews, instants,
    peakHour: peak[0] ? Number(peak[0].h) : null,
    firstChat: first[0]?.t ? Number(first[0].t) : null,
    // Teman = saling follow; tanggalnya saat follow kedua terjadi.
    friendsSince: follows.length === 2 ? Math.max(...follows.map((f) => Number(f.createdAt))) : null,
  };
}
