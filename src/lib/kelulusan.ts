import { once } from './once';
import { randomUUID } from 'crypto';
import { sql } from './db';
import { daysUntil } from './gradFormat';
import { rowUser, userCols } from './queries';
import type { PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_MESSAGE = 300;
export const MAX_DATES = 40;
export const DEFAULT_TITLE = 'Kelulusan Kelas';

/** Migrasi ringan (sekali per instance): tabel dibuat otomatis saat dibuka. */
let done: Promise<void> | null = null;
export function ensureGraduation(): Promise<void> {
  return (done ??= once('kelulusan-1', async () => {
    await sql`create table if not exists grad_config (
      id text primary key, title text not null, grad_at bigint not null, updated_at bigint not null)`;
    await sql`create table if not exists grad_dates (
      id text primary key, title text not null, note text not null default '', at bigint not null, created_at bigint not null)`;
    await sql`create index if not exists grad_dates_at_idx on grad_dates (at)`;
    await sql`create table if not exists grad_messages (
      id text primary key,
      author_id text not null references users(id) on delete cascade,
      text text not null, created_at bigint not null)`;
    await sql`create index if not exists grad_messages_created_idx on grad_messages (created_at desc)`;
    await sql`alter table grad_config enable row level security`;
    await sql`alter table grad_dates enable row level security`;
    await sql`alter table grad_messages enable row level security`;
  }).catch((e) => { done = null; throw e; }));
}

export interface GradConfig { title: string; gradAt: number }
export interface GradDate { id: string; title: string; note: string; at: number }
export interface GradMessage { id: string; text: string; createdAt: number; author: PublicUser; canDelete: boolean }

export async function getConfig(): Promise<GradConfig | null> {
  await ensureGraduation();
  const [r] = await sql<Row[]>`select title, grad_at from grad_config where id = 'main'`;
  return r ? { title: r.title, gradAt: Number(r.gradAt) } : null;
}

export async function setConfig(title: string, gradAt: number) {
  await ensureGraduation();
  await sql`insert into grad_config (id, title, grad_at, updated_at) values ('main', ${title}, ${gradAt}, ${Date.now()})
    on conflict (id) do update set title = excluded.title, grad_at = excluded.grad_at, updated_at = excluded.updated_at`;
}

export async function listDates(): Promise<GradDate[]> {
  await ensureGraduation();
  const rows = await sql<Row[]>`select id, title, note, at from grad_dates order by at asc limit ${MAX_DATES}`;
  return rows.map((r) => ({ id: r.id, title: r.title, note: r.note, at: Number(r.at) }));
}

export async function addDate(title: string, note: string, at: number): Promise<{ id: string } | { error: string }> {
  await ensureGraduation();
  const [{ n }] = await sql<Row[]>`select count(*)::int as n from grad_dates`;
  if (n >= MAX_DATES) return { error: `Maksimal ${MAX_DATES} tanggal penting` };
  const id = randomUUID();
  await sql`insert into grad_dates (id, title, note, at, created_at) values (${id}, ${title}, ${note}, ${at}, ${Date.now()})`;
  return { id };
}

export async function removeDate(id: string) {
  await ensureGraduation();
  return (await sql`delete from grad_dates where id = ${id} returning id`).length > 0;
}

export async function listMessages(me: PublicUser, limit = 100): Promise<GradMessage[]> {
  await ensureGraduation();
  const rows = await sql<Row[]>`
    select m.id, m.text, m.created_at, m.author_id, ${userCols()}
    from grad_messages m left join users u on u.id = m.author_id
    order by m.created_at desc limit ${limit}`;
  return rows.map((r) => ({
    id: r.id, text: r.text, createdAt: Number(r.createdAt), author: rowUser(r),
    canDelete: me.role === 'admin' || r.authorId === me.id,
  }));
}

export async function addMessage(meId: string, text: string) {
  await ensureGraduation();
  const id = randomUUID();
  await sql`insert into grad_messages (id, author_id, text, created_at) values (${id}, ${meId}, ${text}, ${Date.now()})`;
  return id;
}

export async function removeMessage(me: PublicUser, id: string) {
  await ensureGraduation();
  const rows = me.role === 'admin'
    ? await sql`delete from grad_messages where id = ${id} returning id`
    : await sql`delete from grad_messages where id = ${id} and author_id = ${me.id} returning id`;
  return rows.length > 0;
}

/** Sisa hari menuju kelulusan untuk lencana di beranda; null kalau belum diatur atau sudah lewat. */
export async function gradDaysLeft(): Promise<number | null> {
  const c = await getConfig();
  if (!c) return null;
  const d = daysUntil(c.gradAt);
  return d >= 0 ? d : null;
}
