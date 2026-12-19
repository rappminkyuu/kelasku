import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { isBlob, removeUpload, saveUpload } from '@/lib/files';
import { USERNAME_RULE, cleanUsername, usernameTaken } from '@/lib/username';

async function pickImage(form: FormData, key: string): Promise<string | null> {
  const f = form.get(key);
  return isBlob(f) && f.size > 0 ? saveUpload(f) : null;
}

export async function PATCH(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);

  const form = await req.formData();
  const name = String(form.get('name') ?? '').trim().slice(0, 40);
  const bio = String(form.get('bio') ?? '').trim().slice(0, 160);
  const removeAvatar = form.get('removeAvatar') === '1';
  const removeCover = form.get('removeCover') === '1';
  if (!name) return bad('Nama tidak boleh kosong');
  const rawUsername = form.get('username');
  const username = rawUsername === null ? null : cleanUsername(rawUsername);
  if (rawUsername !== null && !username) return bad(USERNAME_RULE);
  if (username && (await usernameTaken(username, me.id))) return bad('Username itu sudah dipakai');

  let avatar: string | null = null;
  let cover: string | null = null;
  try {
    avatar = await pickImage(form, 'avatar');
    cover = await pickImage(form, 'cover');
  } catch (e) {
    await Promise.all([removeUpload(avatar), removeUpload(cover)]);
    return bad((e as Error).message);
  }

  const [dup] = await sql`select 1 from users where lower(name) = ${name.toLowerCase()} and id <> ${me.id}`;
  if (dup) {
    await Promise.all([removeUpload(avatar), removeUpload(cover)]);
    return bad('Nama itu sudah dipakai');
  }

  const [old] = await sql`select avatar, cover, username from users where id = ${me.id}`;
  if (!old) {
    await Promise.all([removeUpload(avatar), removeUpload(cover)]);
    return bad('Akun tidak ditemukan', 404);
  }
  const nextAvatar = avatar ?? (removeAvatar ? null : old.avatar);
  const nextCover = cover ?? (removeCover ? null : old.cover);
  try {
    await sql`update users set name = ${name}, bio = ${bio}, avatar = ${nextAvatar}, cover = ${nextCover}, username = ${username ?? old.username} where id = ${me.id}`;
  } catch {
    await Promise.all([removeUpload(avatar), removeUpload(cover)]);
    return bad('Nama atau username sudah dipakai');
  }

  if (avatar || removeAvatar) await removeUpload(old.avatar);
  if (cover || removeCover) await removeUpload(old.cover);
  return ok();
}