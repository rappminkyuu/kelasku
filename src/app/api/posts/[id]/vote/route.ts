import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { getPoll } from '@/lib/queries';

// Coblos polling { optionId }. Satu suara per orang, tidak bisa diubah.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa ikut polling', 403);
  const body = await req.json().catch(() => null);
  const optionId = typeof body?.optionId === 'string' ? body.optionId : '';

  const [poll] = await sql`select ends_at from polls where post_id = ${params.id}`;
  if (!poll) return bad('Polling tidak ditemukan', 404);
  if (Date.now() >= poll.endsAt) return bad('Polling sudah berakhir');
  const [opt] = await sql`select 1 from poll_options where id = ${optionId} and post_id = ${params.id}`;
  if (!opt) return bad('Pilihan tidak valid');

  await sql`insert into poll_votes (post_id, user_id, option_id) values (${params.id}, ${me.id}, ${optionId}) on conflict do nothing`;
  return ok({ poll: await getPoll(me.id, params.id) });
}
