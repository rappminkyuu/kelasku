import { redirect } from 'next/navigation';
import { ClassBoard } from '@/components/ClassBoard';
import { Header } from '@/components/Header';
import { TaskBoard, type Task } from '@/components/TaskBoard';
import { requireMe } from '@/lib/auth';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function TugasPage() {
  const me = await requireMe('/tugas');
  if (me.role === 'guest') redirect('/');
  const tasks = await sql<Task[]>`
    select t.id, t.subject, t.title, t.note, t.due_at,
      exists(select 1 from task_done d where d.task_id = t.id and d.user_id = ${me.id}) as done,
      (select count(*) from task_done d join users u on u.id = d.user_id and u.role = 'student' where d.task_id = t.id)::int as done_count
    from tasks t where t.due_at > ${Date.now() - 7 * 86_400_000} order by t.due_at`;
  const students = await sql<{ id: string; name: string; isLeader: boolean }[]>`select id, name, is_leader from users where role = 'student' order by name`;
  const canEdit = me.role === 'admin' || students.some((s) => s.id === me.id && s.isLeader);
  return (
    <>
      <Header title="Kelasku Hari Ini" back />
      <ClassBoard myName={me.name} tasks={<TaskBoard tasks={[...tasks]} students={[...students]} canEdit={canEdit} isAdmin={me.role === 'admin'} isStudent={me.role === 'student'} />} />
    </>
  );
}
