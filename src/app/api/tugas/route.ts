import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { notifyUsers } from '@/lib/push';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const b = await req.json().catch(() => null);
  const id = str(b?.id, 60);

  if (b?.op === 'done') {
    if (b.done) await sql`insert into task_done (task_id, user_id) select id, ${me.id} from tasks where id = ${id} on conflict do nothing`;
    else await sql`delete from task_done where task_id = ${id} and user_id = ${me.id}`;
    return ok();
  }
  if (b?.op === 'leader') {
    if (me.role !== 'admin') return bad('Khusus guru / admin', 403);
    await sql`update users set is_leader = (id = ${id}) where role = 'student'`;
    return ok();
  }

  const [u] = await sql`select is_leader from users where id = ${me.id}`;
  if (me.role !== 'admin' && !u?.isLeader) return bad('Khusus guru atau ketua kelas', 403);

  if (b?.op === 'task') {
    const subject = str(b.subject, 40);
    const title = str(b.title, 120);
    const dueAt = Date.parse(`${str(b.due, 16)}:00+07:00`); // waktu WIB
    if (!subject || !title || !(dueAt > Date.now())) return bad('Isi mapel, tugas, dan deadline yang belum lewat');
    await sql`insert into tasks (id, subject, title, note, due_at, created_by, created_at)
      values (${randomUUID()}, ${subject}, ${title}, ${str(b.note, 500)}, ${dueAt}, ${me.id}, ${Date.now()})`;
    const users = await sql`select id from users where role = 'student' and id <> ${me.id}`;
    await notifyUsers(users.map((x) => x.id as string), { title: `Tugas baru: ${subject}`, body: title, url: '/tugas' });
  } else if (b?.op === 'delete_task') await sql`delete from tasks where id = ${id}`;
  else return bad('Permintaan tidak valid');
  return ok();
}
