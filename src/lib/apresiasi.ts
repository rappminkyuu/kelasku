import { once } from './once';
import { randomUUID } from 'crypto';
import { sql } from './db';
import { isLetterId, letterTemplate, type LetterId } from './letterTemplates';
import { rowUser, userCols } from './queries';
import type { PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

/** Batas kiriman per pengirim dalam 24 jam, supaya dinding tidak dibanjiri. */
export const DAILY_LIMIT = 20;

export interface LetterView {
  id: string;
  text: string;
  template: LetterId;
  createdAt: number;
  from: PublicUser;
  to: PublicUser;
  /** Boleh dihapus oleh pengirim, penerima, atau admin. */
  canDelete: boolean;
}
export type WallScope = 'all' | 'to' | 'from';

/** Migrasi ringan (sekali per instance): tabel surat apresiasi dibuat otomatis. */
let done: Promise<void> | null = null;
export function ensureApresiasi(): Promise<void> {
  return (done ??= once('apresiasi-1', async () => {
    await sql`create table if not exists apresiasi (
      id text primary key,
      from_id text not null references users(id) on delete cascade,
      to_id text not null references users(id) on delete cascade,
      text text not null,
      template text not null,
      created_at bigint not null)`;
    await sql`create index if not exists apresiasi_created_idx on apresiasi (created_at desc)`;
    await sql`create index if not exists apresiasi_to_idx on apresiasi (to_id, created_at desc)`;
    await sql`create index if not exists apresiasi_from_idx on apresiasi (from_id, created_at desc)`;
    await sql`alter table apresiasi enable row level security`;
  }).catch((e) => { done = null; throw e; }));
}

async function usersById(ids: string[]): Promise<Map<string, PublicUser>> {
  const out = new Map<string, PublicUser>();
  if (!ids.length) return out;
  const rows = await sql<Row[]>`select ${userCols()} from users u where u.id in ${sql(ids)}`;
  for (const r of rows) { const u = rowUser(r); out.set(u.id, u); }
  return out;
}

export async function listLetters(me: PublicUser, scope: WallScope = 'all', limit = 150): Promise<LetterView[]> {
  await ensureApresiasi();
  const where = scope === 'to' ? sql`where to_id = ${me.id}` : scope === 'from' ? sql`where from_id = ${me.id}` : sql``;
  const rows = await sql<Row[]>`select id, from_id, to_id, text, template, created_at from apresiasi ${where} order by created_at desc limit ${limit}`;
  const users = await usersById(Array.from(new Set(rows.flatMap((r) => [r.fromId as string, r.toId as string]))));
  const out: LetterView[] = [];
  for (const r of rows) {
    const from = users.get(r.fromId);
    const to = users.get(r.toId);
    if (!from || !to) continue;
    out.push({
      id: r.id,
      text: r.text,
      template: letterTemplate(r.template).id,
      createdAt: r.createdAt,
      from,
      to,
      canDelete: me.role === 'admin' || r.fromId === me.id || r.toId === me.id,
    });
  }
  return out;
}

/** Rapikan teks: ganti baris baru, buang spasi di ujung, maksimal satu baris kosong berturut-turut. */
export const cleanLetterText = (v: unknown) =>
  String(v ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export async function createLetter(me: PublicUser, input: { to?: unknown; text?: unknown; template?: unknown }): Promise<{ id: string } | { error: string }> {
  await ensureApresiasi();
  const to = typeof input.to === 'string' ? input.to : '';
  if (!to) return { error: 'Pilih teman yang mau diberi surat' };
  if (to === me.id) return { error: 'Surat ini untuk temanmu, bukan untuk diri sendiri' };
  if (!isLetterId(input.template)) return { error: 'Pilih kertas surat dulu' };
  const tpl = letterTemplate(input.template);
  const text = cleanLetterText(input.text);
  if (!text) return { error: 'Tulis dulu pesan terima kasihmu' };
  if (text.length > tpl.maxChars) return { error: `Pesan terlalu panjang untuk kertas ini (maksimal ${tpl.maxChars} karakter)` };
  const [target] = await sql<Row[]>`select id from users where id = ${to}`;
  if (!target) return { error: 'Teman itu tidak ditemukan' };
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from apresiasi where from_id = ${me.id} and created_at > ${Date.now() - 86_400_000}`;
  if (n >= DAILY_LIMIT) return { error: `Hari ini kamu sudah mengirim ${DAILY_LIMIT} surat. Lanjut besok ya.` };
  const id = randomUUID();
  await sql`insert into apresiasi (id, from_id, to_id, text, template, created_at) values (${id}, ${me.id}, ${to}, ${text}, ${tpl.id}, ${Date.now()})`;
  return { id };
}

export async function deleteLetter(me: PublicUser, id: string): Promise<boolean> {
  await ensureApresiasi();
  const rows = me.role === 'admin'
    ? await sql`delete from apresiasi where id = ${id} returning id`
    : await sql`delete from apresiasi where id = ${id} and (from_id = ${me.id} or to_id = ${me.id}) returning id`;
  return rows.length > 0;
}
