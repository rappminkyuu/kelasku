import { once } from './once';
import { sql } from './db';

/**
 * Kolom/tabel tambahan chat: hapus pesan (untuk semua / untuk saya) dan Identitas Rahasia.
 * Aman dipanggil berulang (dijalankan sekali per proses). SQL yang sama ada di supabase/chat-extras.sql.
 */
let ready: Promise<void> | null = null;
export function ensureChatExtras(): Promise<void> {
  return (ready ??= once('chatExtras-1', async () => {
    await sql`alter table messages add column if not exists deleted_at bigint`;
    await sql`alter table messages add column if not exists alias text`;
    await sql`alter table chat_members add column if not exists alias text`;
    await sql`alter table chat_members add column if not exists typing_as text`;
    await sql`create table if not exists message_hidden (
      message_id text not null references messages(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      created_at bigint not null,
      primary key (message_id, user_id)
    )`;
    await sql`create index if not exists message_hidden_user_idx on message_hidden (user_id)`;
    await sql`alter table message_hidden enable row level security`;
  })
    // Message Recall+: waktu pesan diganti dengan versi baru.
    .then(() => once('chatExtras-2', () => sql`alter table messages add column if not exists edited_at bigint`))
    .catch((e) => { ready = null; throw e; }));
}
