/** Roster & piket kelas. Kalau berubah, cukup edit file ini. */
export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

/** Ubah ke true kalau minggu ganjil/genap di sekolah terbalik dengan yang tampil di aplikasi. */
export const SWAP_WEEK = false;

export interface Slot { subject: string; teacher: string; color: string }
const s = (subject: string, teacher: string, color: string): Slot => ({ subject, teacher, color });
const kejuruan = (teacher: string) => [s('Kejuruan', teacher, '#a3a3a3')];
const PKN = s('PKn', 'Wiwik', '#ff3b3b'), PIL = s('Pilihan', 'Deni', '#ffe14a'), PAI = s('PAI', 'Dona', '#22b8f0');
const BIND = s('B. Indonesia', 'Syahfitri', '#e0701f'), BING = s('B. Inggris', 'Khairul', '#6cab45'), MTK = s('Matematika', 'Agustina', '#4a6cf0');

export const ROSTER = {
  ganjil: [
    { room: 'Lab 4', slots: kejuruan('Al-Habib') },
    { room: 'Lab 4', slots: kejuruan('Al-Habib') },
    { room: 'Lab 5', slots: kejuruan('Al-Habib') },
    { room: 'Lab 5', slots: kejuruan('Al-Habib') },
    { room: 'Lab 5', slots: kejuruan('Zakir') },
  ],
  genap: [
    { room: 'R. Axioo', slots: [s('KIK', 'Amel', '#a466e0')] },
    { room: 'R. Teori 19', slots: [PKN, PIL] },
    { room: 'R. Teori 19', slots: [PAI, BIND, BING] },
    { room: 'R. Teori 19', slots: [BING, MTK, PAI] },
    { room: 'R. Teori 19', slots: [MTK, BIND] },
  ],
};

export const PIKET = [
  ['Lingli Nazwa', 'Jeni Permata', 'Meilina Br Sihotang', 'Gladis Tria', 'Dwi Ghalib', 'Restu Wibasana'],
  ['Asyifa Zahra', 'Aira Zakia', 'Daffa Alif', 'Abdul Rafi', 'Silvia Andita', 'M. Faiz Albany'],
  ['Habibur Rahman', 'Nayla Zanzabila', 'Kayla Zanzabila', 'Ayu Febriani', 'Iqbal Hakiyoko', 'M. Raja Siyo'],
  ['Mutia Zahra', 'Amelia Ahyani', 'Clara Azara', 'Afdika', 'Waddlah Harun'],
  ['Kaira Andriani', 'Hafizah', 'Fahri Ramadhan', 'Ilham Fahrezi', 'Jessica Ayu Sugesti', 'Lila Permata'],
];
export const PIKET_COLORS = ['#f08a98', '#6fb8f0', '#93c47d', '#b99be8', '#f2cc5c'];

/** Hari sekolah yang ditampilkan (Sabtu/Minggu -> Senin depan) dan jenis minggunya, waktu WIB. */
export function schoolNow(now = Date.now()) {
  const d = new Date(now + 7 * 3_600_000);
  const dow = d.getUTCDay();
  const weekend = dow === 0 || dow === 6;
  if (weekend) d.setUTCDate(d.getUTCDate() + (dow === 6 ? 2 : 1));
  // Nomor minggu ISO
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  const odd = (week % 2 === 1) !== SWAP_WEEK;
  return { day: weekend ? 0 : dow - 1, weekend, type: (odd ? 'ganjil' : 'genap') as 'ganjil' | 'genap' };
}
