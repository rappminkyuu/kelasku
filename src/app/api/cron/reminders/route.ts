import { bad, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { purgeExpired } from '@/lib/extras';
import { notifyUsers } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Dipanggil penjadwal tiap ~10 menit. Tahap 1: sehari sebelum deadline, tahap 2: sejam sebelum.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return bad('Tidak diizinkan', 401);
  const now = Date.now();
  let sent = 0;
  for (const [stage, ahead, label] of [[2, 3_600_000, 'kurang dari 1 jam lagi'], [1, 86_400_000, 'kurang dari 24 jam lagi']] as const) {
    const due = await sql`update tasks set reminded = ${stage}
      where reminded < ${stage} and due_at > ${now} and due_at <= ${now + ahead} returning id, subject, title`;
    for (const t of due) {
      const users = await sql`select id from users u where role = 'student'
        and not exists (select 1 from task_done d where d.task_id = ${t.id} and d.user_id = u.id)`;
      await notifyUsers(users.map((u) => u.id as string), { title: `PR ${t.subject}: ${label}`, body: t.title, url: '/tugas', tag: `task:${t.id}` });
      sent++;
    }
  }
  const purged = await purgeExpired().catch(() => 0);
  return ok({ sent, purged });
}
