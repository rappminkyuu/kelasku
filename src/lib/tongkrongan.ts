import { once } from './once';
import { sql } from './db';
import { ensureStudentColumns } from './siswa';

/** Dua ruang tongkrongan tetap. Anggotanya ditentukan otomatis dari jenis kelamin akun (diisi admin). */
export const HANGOUTS = {
  L: { id: 'tongkrongan-cowo', name: 'Tongkrongan Cowo', label: 'Cowo' },
  P: { id: 'tongkrongan-cewe', name: 'Tongkrongan Cewe', label: 'Cewe' },
} as const;
export type Gender = keyof typeof HANGOUTS;

let ready: Promise<void> | null = null;
export function ensureHangoutColumn(): Promise<void> {
  return (ready ??= once('tongkrongan-1', async () => {
    await sql`alter table chats add column if not exists hangout text`;
  }).catch((e) => { ready = null; throw e; }));
}

let lastSync = 0;
/**
 * Menyamakan anggota tongkrongan dengan jenis kelamin akun:
 * yang tidak cocok dikeluarkan, yang cocok dimasukkan. Dijalankan paling sering tiap 20 detik kecuali force.
 */
export async function syncHangouts(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastSync < 20_000) return;
  lastSync = now;
  await Promise.all([ensureStudentColumns(), ensureHangoutColumn()]);
  const [creator] = await sql`select id from users order by (role = 'admin') desc, created_at limit 1`;
  if (!creator) return;
  for (const [g, h] of Object.entries(HANGOUTS)) {
    await sql`insert into chats (id, kind, name, creator_id, created_at, updated_at, hangout)
      values (${h.id}, 'group', ${h.name}, ${creator.id}, ${now}, ${now}, ${g})
      on conflict (id) do update set hangout = excluded.hangout, name = excluded.name`;
  }
  await sql`delete from chat_members cm using chats c, users u
    where cm.chat_id = c.id and c.hangout is not null and u.id = cm.user_id and u.gender is distinct from c.hangout`;
  await sql`insert into chat_members (chat_id, user_id, joined_at, read_at)
    select c.id, u.id, 0, ${now} from chats c join users u on u.gender = c.hangout where c.hangout is not null
    on conflict do nothing`;
}
