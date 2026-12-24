import { sql } from './db';
import { listUsers } from './queries';
import type { PublicUser } from './types';

/** Data jaringan pertemanan: semua akun + semua relasi follow. */
export interface GraphData {
  users: PublicUser[];
  /** [pengikut, yang diikuti] */
  follows: [string, string][];
}

export async function getSocialGraph(): Promise<GraphData> {
  const [users, rows] = await Promise.all([
    listUsers(),
    sql<{ followerId: string; followeeId: string }[]>`select follower_id, followee_id from follows`,
  ]);
  return { users, follows: rows.map((r) => [r.followerId, r.followeeId]) };
}
