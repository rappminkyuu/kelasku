import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { AUTO_HIDE_REPORTS } from '@/lib/reactions';

// Laporkan postingan. Setelah beberapa laporan dari orang berbeda, postingan otomatis disembunyikan sampai admin memeriksanya.
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa melapor', 403);
  await ensureExtras();
  const [p] = await sql`select author_id from posts where id = ${params.id}`;
  if (!p) return bad('Postingan tidak ditemukan', 404);
  if (p.authorId === me.id) return bad('Ini postinganmu sendiri, hapus saja kalau tidak mau ditampilkan', 400);

  await sql`insert into post_reports (post_id, user_id, created_at) values (${params.id}, ${me.id}, ${Date.now()}) on conflict do nothing`;
  const [c] = await sql`select count(*)::int as n from post_reports where post_id = ${params.id}`;
  const hidden = c.n >= AUTO_HIDE_REPORTS;
  if (hidden) await sql`update posts set hidden = true where id = ${params.id}`;
  return ok({ reported: true, hidden });
}
