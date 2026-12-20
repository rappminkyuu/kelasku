import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { REACTIONS } from '@/lib/reactions';

// Beri / ganti / cabut reaksi emoji. Mengirim emoji yang sama dua kali = mencabutnya.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa memberi reaksi', 403);
  const body = await req.json().catch(() => null);
  const emoji = String(body?.emoji ?? '');
  if (!(REACTIONS as readonly string[]).includes(emoji)) return bad('Reaksi tidak valid');
  await ensureExtras();

  const [p] = await sql`select 1 from posts where id = ${params.id} and not hidden and (expires_at is null or expires_at > ${Date.now()})`;
  if (!p) return bad('Postingan tidak ditemukan', 404);

  const [cur] = await sql`select emoji from post_reactions where post_id = ${params.id} and user_id = ${me.id}`;
  if (cur?.emoji === emoji) {
    await sql`delete from post_reactions where post_id = ${params.id} and user_id = ${me.id}`;
  } else {
    await sql`insert into post_reactions (post_id, user_id, emoji, created_at) values (${params.id}, ${me.id}, ${emoji}, ${Date.now()})
      on conflict (post_id, user_id) do update set emoji = excluded.emoji, created_at = excluded.created_at`;
  }
  const rows = await sql`select emoji, count(*)::int as n from post_reactions where post_id = ${params.id} group by emoji`;
  const [mine] = await sql`select emoji from post_reactions where post_id = ${params.id} and user_id = ${me.id}`;
  return ok({ reactions: rows.map((r) => ({ emoji: r.emoji, count: r.n })), mine: mine?.emoji ?? null });
}
