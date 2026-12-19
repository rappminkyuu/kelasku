import { sql } from './db';
import { handleOf } from './format';
import { ensureStudentColumns } from './siswa';

export interface BirthdayPerson {
  id: string;
  name: string;
  handle: string;
  avatar: string | null;
  gender: 'L' | 'P' | null;
  age: number;
  dayLabel: string; // "8 Agustus"
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Tanggal hari ini menurut WIB (UTC+7). */
function todayWib() {
  const j = new Date(Date.now() + 7 * 3600 * 1000);
  return { y: j.getUTCFullYear(), m: j.getUTCMonth() + 1, d: j.getUTCDate() };
}

/** Siapa yang berulang tahun hari ini. Yang lahir 29 Februari dirayakan 28 Februari di tahun biasa. */
export async function todaysBirthdays(): Promise<{ date: string; people: BirthdayPerson[] }> {
  await ensureStudentColumns();
  const { y, m, d } = todayWib();
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const feb29 = !leap && m === 2 && d === 28;
  const rows = await sql`
    select id, name, username, avatar, gender, to_char(birth_date, 'YYYY-MM-DD') as birth
    from users
    where role <> 'guest' and birth_date is not null
      and ((extract(month from birth_date)::int = ${m} and extract(day from birth_date)::int = ${d})
        or (${feb29} and extract(month from birth_date)::int = 2 and extract(day from birth_date)::int = 29))
    order by name`;
  const people = rows.map((r) => {
    const [by, bm, bd] = (r.birth as string).split('-').map(Number);
    return {
      id: r.id as string,
      name: r.name as string,
      handle: handleOf({ name: r.name as string, username: r.username as string | null }),
      avatar: (r.avatar as string | null) ?? null,
      gender: r.gender === 'L' || r.gender === 'P' ? (r.gender as 'L' | 'P') : null,
      age: y - by,
      dayLabel: `${bd} ${MONTHS[bm - 1]}`,
    };
  });
  return { date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, people };
}
