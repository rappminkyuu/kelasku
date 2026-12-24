import { sql } from './db';
import { once } from './once';

let ready: Promise<void> | null = null;
export function ensureCanvas(): Promise<void> {
  return (ready ??= once('canvas-1', async () => {
    await sql`create sequence if not exists canvas_rev`;
    await sql`create table if not exists canvas_items (
      id uuid primary key, user_id text not null, data jsonb,
      rev bigint not null default nextval('canvas_rev'), created_at bigint not null)`;
    await sql`create index if not exists canvas_items_rev on canvas_items (rev)`;
    await sql`alter table canvas_items enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}
