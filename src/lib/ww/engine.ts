// ============================================================
//  WEREWOLF KELASKU — engine game
//  Versi serverless: tidak ada timer di server. Seluruh state game disimpan di database
//  (bisa di-JSON-kan), lalu dimajukan oleh tick() setiap kali ada pemain yang meminta data.
// ============================================================
import { ROLES, TEAM_NAME } from './roles';

export const CFG = { MIN: 6, MAX: 15, EXT_MIN: 10, INTRO_MS: 10000, HEAD_MS: 45000, HEAD_DONE_MS: 4000, DAY_MS: 90000, VOTE_MS: 45000, NIGHT_MS: 60000, NIGHT_P1_MS: 40000, SHOT_MS: 25000, PAUSE_MS: 3000 };

export interface Player {
  uid: string; name: string; avatar: string | null; no: number; alive: boolean; left?: boolean;
  role: string; team: string; role0: string; team0: string; cause?: string | null; use: Record<string, number>;
  lover?: string | null; won?: boolean; target?: string | null; doused?: string[]; revived?: boolean;
}
export interface Option { label: string; value: string }
export interface Spec { intro: string; pair?: boolean; polls: { id: string; title: string; options: Option[] }[] }
type BallotKind = 'head' | 'wolf' | 'own' | 'vote';
export interface Ballot { kind: BallotKind; owner?: string; other?: string; noSelf?: string; votes: Record<string, { pollId: string; value: string }> }
export interface Poll { id: string; ballot: string; to: string; title: string; options: Option[] }
export interface Death { p: Player; cause: string; voters?: Player[] }
interface SavedDeath { uid: string; cause: string; voters?: string[] }
export interface Msg { ch: string; kind: 'sys' | 'chat'; text: string; uid?: string; name?: string; to?: string; vis: string[] | null; t: number; phase: string; night: number }
export interface Result { id: string; side: string; title: string; reveal: string; endedAt: number; startedAt: number; nights: number; players: { uid: string; name: string; role: string; role0: string; team0: string; rl: string; alive: boolean; win: boolean }[] }
interface NightAct { uid: string; role: string; boxes: Record<string, string> }
interface NightCtx {
  acts: NightAct[]; wolfBox: string; witch: string | null; witchBlocked: boolean; healBox?: string; poisonBox?: string;
  cands: string[]; due: string[]; victim: string | null; guard: string | null; body: [string, string] | null; hip: string | null;
  arsonist: string | null; ignite: boolean; gamble: [string, string, string] | null; necro: [string, string] | null;
}
type Step = 'lobby' | 'intro' | 'head' | 'headDone' | 'night' | 'witch' | 'shot' | 'day' | 'vote' | 'pause';

export interface Room {
  code: string; isPublic: boolean; host: string; round: number; step: Step; phase: string; night: number;
  endsAt: number; total: number; startedAt: number; players: Player[]; head: string | null;
  potion: { heal: boolean; poison: boolean }; lovers: string[] | null; pending: { uid: string; dieNight: number; kind: string }[];
  pm: { to: string; text: string }[]; pub: string[];
  silenced: string[]; blackmail: string[]; trick: string[]; frame: string[]; illu: string[]; blocked: string[];
  lastRevived: string[]; lastDeaths: SavedDeath[]; lastGuard: string | null;
  polls: Record<string, Poll>; boxes: Record<string, Ballot>; seq: number;
  nc: NightCtx | null;
  shots: { queue: SavedDeath[]; lines: string[]; next: 'morning' | 'vote'; cur: SavedDeath | null; box: string } | null;
  music: { title: string; artist: string; audio: string; cover: string } | null;
  last: Result | null;
  /** sementara, tidak disimpan */
  now: number; out: Msg[]; finished?: Result;
}

const NONE = '__none__';
const bar = '━━━━━━━━━━━━━━━━';
const same = (a?: string | null, b?: string | null) => !!a && !!b && a === b;
const uniq = <T,>(arr: T[]) => [...new Set(arr)];
const rand = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = <T,>(arr: T[]) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const secs = (ms: number) => Math.round(ms / 1000);
export const getP = (room: Room, uid?: string | null) => room.players.find((p) => same(p.uid, uid));
const alive = (room: Room) => room.players.filter((p) => p.alive);
const roleOf = (p: Player) => ROLES[p.role];
const isWolf = (p: Player) => p.role === 'werewolf' && p.team === 'wolf';
const tag = (p: Player) => p.name;
const label = (p: Player) => `${p.no}. ${p.name}`.slice(0, 40);
const playing = (room: Room) => room.step !== 'lobby';

// ---------------------------- PESAN ----------------------------
const msg = (room: Room, m: Omit<Msg, 't' | 'phase' | 'night'>) => { room.out.push({ ...m, t: room.now, phase: room.phase, night: room.night }); };
/** to = 'all' (semua pemain) atau uid pemain (pesan pribadi) */
export function say(room: Room, to: string, text: string) {
  if (to === 'all') msg(room, { ch: 'main', kind: 'sys', text, vis: null });
  else msg(room, { ch: 'pm', kind: 'sys', text, to, vis: [to] });
}
function canChat(room: Room, p: Player, ch: string) {
  if (!playing(room)) return ch === 'main';
  const ph = room.phase;
  if (ch === 'main') return p.alive && ['head', 'day', 'vote'].includes(ph) && !(['day', 'vote'].includes(ph) && room.silenced.includes(p.uid));
  if (ch === 'wolf') return p.alive && p.team === 'wolf' && ph === 'night';
  if (ch === 'hyp') return p.alive && p.team === 'hyp' && ph === 'night';
  if (ch === 'lovers') return p.alive && !!p.lover && ph === 'night';
  if (ch === 'dead') return !p.alive;
  return false;
}
const audience = (room: Room, ch: string) => ch === 'main' ? null : room.players.filter((p) =>
  ch === 'wolf' ? p.team === 'wolf' : ch === 'hyp' ? p.team === 'hyp' : ch === 'lovers' ? !!p.lover : !p.alive).map((p) => p.uid);

export function chatSend(room: Room, uid: string, ch: string, raw: string): string | null {
  const text = String(raw || '').trim().slice(0, 300);
  const p = getP(room, uid);
  if (!text) return 'Pesan kosong';
  if (!p || p.left || !canChat(room, p, ch)) return 'Chat ini sedang ditutup';
  msg(room, { ch, kind: 'chat', uid, name: p.name, text, vis: audience(room, ch) });
  return null;
}

// ---------------------------- WAKTU & PILIHAN ----------------------------
function wait(room: Room, step: Step, ms: number) {
  room.step = step;
  room.total = ms;
  room.endsAt = room.now + ms;
}
function newBox(room: Room, kind: BallotKind, extra: Partial<Ballot> = {}) {
  const id = `b${++room.seq}`;
  room.boxes[id] = { kind, votes: {}, ...extra };
  return id;
}
function addPoll(room: Room, to: string, title: string, options: Option[], ballot: string) {
  const id = `p${++room.seq}`;
  room.polls[id] = { id, ballot, to, title, options: options.map((o) => ({ label: o.label, value: o.value })) };
}
const closeBox = (room: Room, box?: string) => {
  for (const q of Object.values(room.polls)) if (q.ballot === box) delete room.polls[q.id];
};
/** pilihan satu pemain di sebuah kotak suara */
const choiceOf = (room: Room, box: string | undefined, uid: string) => (box ? room.boxes[box]?.votes[uid]?.value : undefined);
function canVote(room: Room, b: Ballot, p: Player) {
  if (p.left) return false;
  if (b.kind === 'head') return p.alive;
  if (b.kind === 'wolf') return p.alive && isWolf(p);
  if (b.kind === 'vote') return p.alive && !room.blackmail.includes(p.uid);
  return b.owner === p.uid;
}

export function vote(room: Room, uid: string, pollId: string, value: string | null): string | null {
  const poll = room.polls[pollId];
  if (!poll) return 'Pilihan sudah ditutup';
  const p = getP(room, uid);
  if (!p) return 'Kamu bukan pemain room ini';
  if (poll.to !== 'all' && poll.to !== uid) return 'Bukan pilihanmu';
  const b = room.boxes[poll.ballot];
  if (!b || !canVote(room, b, p)) return 'Kamu tidak bisa memilih sekarang';
  const prev = b.votes[uid];
  if (value == null || value === NONE) {
    if (prev && prev.pollId === poll.id) { delete b.votes[uid]; if (b.kind === 'wolf') wolfNotice(room, poll.ballot, p, undefined, prev.value); }
    return null;
  }
  if (!poll.options.some((o) => o.value === value)) return 'Opsi tidak valid';
  if (b.kind === 'vote' && value === uid) return 'Kamu tidak bisa memilih dirimu sendiri.';
  if (b.noSelf && value === b.noSelf) return 'Kamu tidak bisa meracuni dirimu sendiri.';
  if (b.other && choiceOf(room, b.other, uid) === value) return 'Pilih dua pemain yang berbeda.';
  if (prev && prev.value === value && prev.pollId === poll.id) return null;
  b.votes[uid] = { pollId: poll.id, value };
  if (b.kind === 'wolf') wolfNotice(room, poll.ballot, p, value, prev?.value);
  return null;
}

/** werewolf diberi tahu pilihan rekannya */
function wolfNotice(room: Room, box: string, p: Player, next?: string, prev?: string) {
  const wl = alive(room).filter(isWolf);
  const name = next ? getP(room, next)?.name : null;
  const text = !next ? `🐺 *${p.name}* membatalkan pilihannya.` : !prev ? `🐺 *${p.name}* memilih *${name}* sebagai korban.` : `🐺 *${p.name}* telah mengganti pilihan ke *${name}*.`;
  const picks = wl.map((w) => choiceOf(room, box, w.uid));
  const all = picks.every(Boolean) && new Set(picks).size === 1;
  const status = all ? `✅ Kalian *sepakat*: ${getP(room, picks[0])!.name}` : '⚠️ Belum sepakat — semua werewolf harus memilih orang yang sama.';
  for (const w of wl) if (w !== p) say(room, w.uid, `${text}\n${status}`);
}

function listText(room: Room) {
  const lines = room.players.map((p) => {
    const crown = same(p.uid, room.head) ? ' 👑' : '';
    return p.alive ? `${p.no}. ${tag(p)}${crown} — ✅ hidup` : `${p.no}. ${tag(p)} — 💀 ${roleOf(p).emoji} ${roleOf(p).name}`;
  });
  return `👥 *Pemain* — hidup ${alive(room).length}/${room.players.length}\n\n${lines.join('\n')}`;
}

// ---------------------------- ROLE ----------------------------
const WOLF_SUP = ['illusionist', 'puppeteer', 'silencer', 'blackmailer', 'framer', 'trickster', 'poisoner']
const EXT_POOL = ['cupid', 'swapster', 'bodyguard', 'detective', 'spy', 'thief', 'hunter', 'avenger', 'plague', 'necromancer', 'phantom', 'amnesiac', 'gambler', 'mayor', 'joker', 'survivor', 'executioner', 'hipnotis', 'arsonist']
const SOLO_KILL = ['hipnotis', 'arsonist']

function makeRoles(n: number): string[] {
  const wolves = n >= 10 ? 3 : 2
  const roles = [...Array(wolves).fill('werewolf'), 'seer', 'guard']
  if (n >= 8) roles.push('witch')
  if (n < CFG.EXT_MIN) {
    // di bawah batas: role dasar saja
    while (roles.length < n) roles.push('villager')
    return shuffle(roles)
  }
  // mode role tambahan: 1 slot serigala bisa diganti role pendukung (selalu sisa >= 2 werewolf)
  if (Math.random() < 0.75) roles[0] = rand(WOLF_SUP)
  const slots = n - roles.length
  const villagers = Math.max(1, Math.round(slots / 3))
  const pick: string[] = []
  let solo = 0
  for (const k of shuffle(EXT_POOL)) {
    if (pick.length >= slots - villagers) break
    if (SOLO_KILL.includes(k)) {
      if (solo >= 1) continue
      solo++
    }
    pick.push(k)
  }
  roles.push(...pick)
  while (roles.length < n) roles.push('villager')
  return shuffle(roles)
}

function assignRole(room: Room, p: Player, role: string) {
  p.role = role;
  p.team = ROLES[role].team;
  p.use = {};
  if (role === 'arsonist') p.doused = [];
  if (role === 'executioner') initExecutioner(room, p);
}
function initExecutioner(room: Room, p: Player) {
  const cand = room.players.filter((x) => x !== p && x.alive && x.team !== 'wolf' && x.role !== 'executioner');
  if (cand.length) p.target = rand(cand).uid;
  else { p.role = 'villager'; p.team = 'village'; }
}
function compositionText(room: Room) {
  const count: Record<string, number> = {};
  for (const p of room.players) count[p.role] = (count[p.role] || 0) + 1;
  return Object.keys(ROLES).filter((k) => count[k]).map((k) => `${ROLES[k].emoji} ${ROLES[k].name}: ${count[k]}`).join('\n');
}
function sendRolePM(room: Room, p: Player, head?: string) {
  const r = roleOf(p);
  let text = `${head || `${r.emoji} *ROLE KAMU: ${r.name.toUpperCase()}*`}\n${bar}\n${r.desc}`;
  if (p.team === 'wolf') {
    const mates = room.players.filter((w) => w !== p && w.team === 'wolf').map((w) => `• ${label(w)}${w.role !== 'werewolf' ? ` (${ROLES[w.role].name})` : ''}`);
    text += `\n\n🐺 *Rekan tim serigala:*\n${mates.length ? mates.join('\n') : '(kamu sendirian)'}`;
  }
  if (p.role === 'executioner' && p.target) text += `\n\n🎯 *Target rahasiamu:* ${getP(room, p.target)?.name}`;
  text += '\n\n🤫 Jangan beri tahu siapa pun role-mu. Aksi malam akan muncul di tab *Aksi*.';
  say(room, p.uid, text);
}

const isKillerSide = (p: Player) => p.role === 'arsonist' || p.team === 'hyp'

function checkWinner(room: Room) {
  const a = alive(room)
  if (!a.length) return 'none'
  if (room.lovers && a.length === 2 && a.every((p) => p.lover)) return 'lovers'
  const wolfN = a.filter((p) => p.team === 'wolf').length
  const killers = a.filter(isKillerSide)
  if (wolfN === 0 && killers.length === 0) return 'village'
  if (wolfN > 0 && wolfN >= a.length - wolfN) return 'wolf'
  if (wolfN === 0 && killers.length === a.length) {
    if (a.every((p) => p.team === 'hyp')) return 'hyp'
    if (a.every((p) => p.role === 'arsonist')) return 'arsonist'
  }
  return null
}

function kill(room: Room, p: Player | undefined, cause: string) {
  if (!p || !p.alive) return false
  p.alive = false
  p.cause = cause || 'unknown'
  return true
}

const CAUSE_NOTE: Record<string, string> = {
  love: ' 💔 (ikut mati karena pasangannya)',
  shot: ' 🏹 (tertembak Hunter)',
  revenge: ' ⚔️ (dibawa mati Avenger)',
  'gamble-fail': ' 🎰 (salah tebak)',
  gamble: ' 🎰 (korban tebakan Gambler)',
  guard: ' 💂 (mengorbankan diri sebagai Bodyguard)',
  fire: ' 🔥 (terbakar)',
}
const deathLine = (d: Death) => `💀 ${tag(d.p)} — ${roleOf(d.p).emoji} *${roleOf(d.p).name}*${CAUSE_NOTE[d.cause] || ''}`

const pmq = (room: Room, to: string, text: string) => { room.pm.push({ to, text }) }
function flushPM(room: Room) {
  for (const x of room.pm) say(room, x.to, x.text)
  room.pm = []
}
const pubq = (room: Room, text: string) => { room.pub.push(text) }
const takePub = (room: Room) => {
  const t = room.pub.join('\n')
  room.pub = []
  return t
}

// Efek instan akibat kematian: pasangan ikut mati, Joker/Executioner, pengikut Hipnotis bebas.
// list = [{ p, cause, voters? }] yang sudah di-kill. Return: semua kematian (termasuk tambahan).
function cascade(room: Room, list: Death[]): Death[] {
  const all = [...list]
  for (let i = 0; i < all.length; i++) {
    const d = all[i]
    const p = d.p
    if (p.lover) {
      const partner = getP(room, p.lover)
      if (partner && partner.alive) {
        kill(room, partner, 'love')
        all.push({ p: partner, cause: 'love' })
      }
    }
    if (p.role === 'hipnotis') {
      for (const x of room.players) if (x !== p && x.team === 'hyp') x.team = ROLES[x.role].team
    }
    if (p.role === 'joker' && d.cause === 'vote' && !p.won) {
      p.won = true
      pubq(room, `🃏 *JOKER MENANG!* ${tag(p)} berhasil membuat dirinya digantung. Warga telah tertipu! (Game tetap lanjut.)`)
    }
    for (const x of room.players) {
      if (x.role === 'executioner' && x.alive && x.target && same(x.target, p.uid)) {
        if (d.cause === 'vote') {
          x.won = true
          pubq(room, `🎯 *EXECUTIONER MENANG!* ${tag(x)} berhasil membuat targetnya digantung. (Game tetap lanjut.)`)
          x.target = null
        } else {
          x.role = 'villager'
          x.team = 'village'
          x.target = null
          pmq(room, x.uid, '🎯 Targetmu mati bukan karena digantung, jadi tujuanmu gagal. Kamu kini menjadi *Warga* biasa.')
        }
      }
    }
  }
  return all
}

const save = (d: Death): SavedDeath => ({ uid: d.p.uid, cause: d.cause, voters: d.voters?.map((x) => x.uid) });
const load = (room: Room, d: SavedDeath): Death => ({ p: getP(room, d.uid)!, cause: d.cause, voters: d.voters?.map((u) => getP(room, u)!) });

const optsOf = (list: Player[]): Option[] => list.map((p) => ({ label: label(p), value: p.uid }))
const others = (room: Room, p: Player) => alive(room).filter((x) => x !== p)
const single = (intro: string, title: string, list: Player[], id?: string): Spec | null => (list.length ? { intro, polls: [{ id: id || 't', title, options: optsOf(list) }] } : null)
const pair = (intro: string, ta: string, la: Player[], tb: string, lb: Player[]): Spec | null => (la.length && lb.length ? { intro, pair: true, polls: [{ id: 'a', title: ta, options: optsOf(la) }, { id: 'b', title: tb, options: optsOf(lb) }] } : null)
const nUse = (p: Player, k: string): number => p.use[k] || 0

const SKILLS: Record<string, (room: Room, p: Player) => Spec | null> = {
  seer: (room, p) => single('🔮 *GILIRAN SEER*\nPilih 1 pemain yang ingin kamu terawang. Hasilnya dikirim menjelang pagi.', '🔮 Terawang siapa?', others(room, p)),
  guard: (room, p) => {
    const last = room.lastGuard ? getP(room, room.lastGuard) : null
    const list = alive(room).filter((x) => !same(x.uid, room.lastGuard))
    return single(`🛡️ *GILIRAN GUARD*\nPilih 1 pemain yang ingin kamu lindungi (boleh dirimu sendiri).${last ? `\n(Tidak bisa memilih ${last.name}, karena kemarin sudah kamu lindungi.)` : ''}`, '🛡️ Lindungi siapa?', list)
  },
  bodyguard: (room, p) => single('💂 *GILIRAN BODYGUARD*\nPilih 1 pemain untuk kamu jaga. Kalau dia diserang, *kamu* yang mati menggantikannya.', '💂 Jaga siapa?', others(room, p)),
  detective: (room, p) => pair('🕵️ *GILIRAN DETECTIVE*\nPilih 2 pemain (dua pilihan). Kamu akan tahu apakah mereka satu kubu atau beda kubu.', '🕵️ Pemain pertama', alive(room), '🕵️ Pemain kedua', alive(room)),
  spy: (room, p) => single('👁️ *GILIRAN SPY*\nPilih 1 pemain. Kamu akan tahu siapa saja yang dia kunjungi malam ini.', '👁️ Intip siapa?', others(room, p)),
  cupid: (room, p) => (room.lovers ? null : pair('💘 *GILIRAN CUPID*\nPilih 2 pemain (dua pilihan) untuk dijadikan *pasangan*. Boleh siapa saja, termasuk dirimu. Kalau satu mati, yang lain ikut mati.', '💘 Pasangan #1', alive(room), '💘 Pasangan #2', alive(room))),
  hipnotis: (room, p) => {
    if (!p.use.recruited) {
      return {
        intro: '🌀 *GILIRAN HIPNOTIS*\nKamu bisa *merekrut 1 pemain acak* (hoki-hokian, bisa warga bisa werewolf), hanya sekali. Sebelum merekrut kamu belum bisa membunuh.',
        polls: [{ id: 'r', title: '🌀 Rekrut sekarang?', options: [{ label: '🌀 Ya, rekrut 1 pemain acak', value: 'yes' }, { label: '⏳ Belum, nanti saja', value: 'no' }] }],
      }
    }
    return single('🌀 *GILIRAN HIPNOTIS*\nKemampuan membunuhmu sudah terbuka. Pilih 1 korban malam ini.', '🌀 Bunuh siapa?', others(room, p).filter((x) => x.team !== 'hyp'))
  },
  illusionist: (room, p) => single('🎭 *GILIRAN ILLUSIONIST*\nPilih 1 pemain. Hasil pemeriksaan Seer/Detective terhadapnya malam ini akan *dibalik*.', '🎭 Ilusi siapa?', others(room, p)),
  puppeteer: (room, p) => pair('🪆 *GILIRAN PUPPETEER*\nPilih 2 pemain (dua pilihan): *boneka* lalu *arah baru*. Aksi 1 target milik boneka akan dibelokkan ke arah baru.', '🪆 Boneka (yang dikendalikan)', others(room, p), '🪆 Arahkan ke siapa?', alive(room)),
  silencer: (room, p) => single('🤐 *GILIRAN SILENCER*\nPilih 1 pemain yang akan dibungkam besok (chat desanya dikunci).', '🤐 Bungkam siapa?', others(room, p)),
  blackmailer: (room, p) => single('📩 *GILIRAN BLACKMAILER*\nPilih 1 pemain yang tidak boleh ikut voting besok.', '📩 Peras siapa?', others(room, p)),
  framer: (room, p) => single('🖼️ *GILIRAN FRAMER*\nPilih 1 pemain yang akan tampak seperti Werewolf jika diperiksa malam ini.', '🖼️ Jebak siapa?', others(room, p)),
  trickster: (room, p) => (nUse(p, 'trick') < 2 ? single(`🎲 *GILIRAN TRICKSTER* (sisa ${2 - nUse(p, 'trick')}x)\nPilih 1 pemain. Suaranya di voting besok dialihkan ke pemain acak.`, '🎲 Kacaukan suara siapa?', others(room, p)) : null),
  thief: (room, p) => (nUse(p, 'steal') < 1 ? single('🥷 *GILIRAN THIEF* (sekali seumur game)\nPilih 1 pemain, kamu mencuri role-nya dan dia jadi Warga biasa.', '🥷 Curi role siapa?', others(room, p)) : null),
  swapster: (room, p) => (nUse(p, 'swap') < 2 ? pair(`🔄 *GILIRAN SWAPSTER* (sisa ${2 - nUse(p, 'swap')}x)\nPilih 2 pemain (dua pilihan). Aksi malam yang menuju satu pemain akan tertukar ke pemain satunya.`, '🔄 Pemain pertama', alive(room), '🔄 Pemain kedua', alive(room)) : null),
  poisoner: (room, p) => (nUse(p, 'poison') < 2 ? single(`☠️ *GILIRAN POISONER* (sisa ${2 - nUse(p, 'poison')}x)\nPilih 1 pemain untuk diracun. Dia mati pada malam berikutnya.`, '☠️ Racuni siapa?', others(room, p)) : null),
  arsonist: (room, p) => {
    const dz = (p.doused || []).map((j) => getP(room, j)!).filter((x) => x && x.alive)
    const fresh = others(room, p).filter((x) => !dz.includes(x))
    const options: Option[] = []
    if (dz.length) options.push({ label: `🔥 BAKAR ${dz.length} pemain yang sudah disiram`, value: 'ignite' })
    for (const x of fresh) options.push({ label: `🛢️ Siram ${label(x)}`.slice(0, 100), value: x.uid })
    if (!options.length) return null
    return { intro: `🔥 *GILIRAN ARSONIST*\nSudah tersiram: ${dz.length ? dz.map((x) => x.name).join(', ') : '-'}\nPilih: siram 1 pemain baru, atau bakar semua yang sudah tersiram.`, polls: [{ id: 't', title: '🔥 Siram / bakar?', options }] }
  },
  plague: (room, p) => (nUse(p, 'plague') < 1 ? single('🦠 *GILIRAN PLAGUE DOCTOR* (sekali seumur game)\nPilih 1 pemain untuk ditulari penyakit. Dia mati 2 malam lagi.', '🦠 Tulari siapa?', others(room, p)) : null),
  necromancer: (room, p) => {
    if (room.night < 2 || nUse(p, 'revive') >= 1) return null
    const list = room.players.filter((x) => !x.alive && x.cause !== 'vote' && x.cause !== 'love' && !x.lover && !x.revived)
    return single('⚰️ *GILIRAN NECROMANCER* (sekali seumur game)\nPilih 1 pemain yang mati di malam hari untuk dihidupkan kembali saat pagi.', '⚰️ Hidupkan siapa?', list)
  },
  phantom: (room, p) => {
    if (p.alive || nUse(p, 'haunt') >= 1) return null
    return single('👻 *ROHMU MASIH BISA MENGHANTUI* (sekali)\nPilih 1 pemain hidup. Kemampuan malamnya diblokir malam ini.', '👻 Hantui siapa?', alive(room))
  },
  amnesiac: (room, p) => {
    if (nUse(p, 'amnesia') >= 1) return null
    const list = room.players.filter((x) => !x.alive && x.role !== 'amnesiac')
    return single('🧠 *GILIRAN AMNESIAC* (sekali seumur game)\nPilih 1 pemain yang sudah mati. Kamu mendapatkan role-nya.', '🧠 Ambil role siapa?', list)
  },
  gambler: (room, p) => {
    if (nUse(p, 'gamble') >= 1) return null
    const others1 = others(room, p)
    const roleOpts = Object.keys(ROLES)
      .filter((k) => room.players.some((x) => x.role === k))
      .map((k) => ({ label: `${ROLES[k].emoji} ${ROLES[k].name}`, value: k }))
    if (!others1.length) return null
    return {
      intro: '🎰 *GILIRAN GAMBLER* (sekali seumur game)\nPilih 1 pemain (pilihan pertama) lalu tebak role-nya (pilihan kedua).\n✅ Benar: dia mati.  ❌ Salah: kamu yang mati.\nTidak memilih salah satunya = batal.',
      polls: [{ id: 't', title: '🎰 Tebak siapa?', options: optsOf(others1) }, { id: 'r', title: '🎰 Tebakan role-nya?', options: roleOpts }],
    }
  },
}

// ---------------------------- MULAI ----------------------------
export function startGame(room: Room) {
  room.round++;
  Object.assign(room, {
    night: 0, head: null, potion: { heal: true, poison: true }, lovers: null, pending: [], pm: [], pub: [], silenced: [], blackmail: [], trick: [],
    frame: [], illu: [], blocked: [], lastRevived: [], lastDeaths: [], lastGuard: null, polls: {}, boxes: {}, nc: null, shots: null, startedAt: room.now,
  });
  const roles = makeRoles(room.players.length);
  room.players.forEach((p, i) => {
    p.role = roles[i]; p.team = ROLES[p.role].team; p.role0 = p.role; p.team0 = p.team;
    p.use = {}; p.lover = null; p.won = false; p.alive = true; p.cause = null; p.target = null; p.revived = false;
    p.doused = p.role === 'arsonist' ? [] : undefined;
  });
  for (const p of room.players) if (p.role === 'executioner') initExecutioner(room, p);
  room.phase = 'intro';
  say(room, 'all', `🐺 *GAME WEREWOLF DIMULAI!*\n${bar}\n👥 ${room.players.length} pemain\n\n🎭 *Susunan role*\n${compositionText(room)}\n\nRole-mu ada di tab Aksi. Jangan bocorkan ke siapa pun!\nPertama, kita pilih *Kepala Desa*...`);
  for (const p of room.players) sendRolePM(room, p);
  wait(room, 'intro', CFG.INTRO_MS);
}

// ---------------------------- KEPALA DESA ----------------------------
function startHead(room: Room) {
  room.phase = 'head';
  room.boxes = {};
  const box = newBox(room, 'head');
  say(room, 'all', `👑 *PEMILIHAN KEPALA DESA*\n${bar}\nSebelum malam pertama, warga desa harus memilih pemimpin. Kepala desa punya *suara 2x* saat voting siang.\n\n🗳️ Pilih lewat *tab Aksi*.\n⏳ Waktu: *${secs(CFG.HEAD_MS)} detik*\n\n⚠️ Pilih dengan bijak... siapa tahu seekor serigala menyamar jadi pemimpin 😈`);
  addPoll(room, 'all', '👑 Pilih Kepala Desa', optsOf(alive(room)), box);
  wait(room, 'head', CFG.HEAD_MS);
}
const boxOfPublicPoll = (room: Room) => Object.values(room.polls).find((q) => q.to === 'all')?.ballot;
function endHead(room: Room) {
  const box = boxOfPublicPoll(room);
  const tally = new Map<string, number>();
  for (const { value } of Object.values(box ? room.boxes[box].votes : {})) tally.set(value, (tally.get(value) || 0) + 1);
  closeBox(room, box);
  const living = alive(room);
  let winner: Player;
  let note = '';
  const ranked = [...tally].filter(([j]) => getP(room, j)?.alive);
  if (!ranked.length) {
    winner = rand(living);
    note = 'Tidak ada yang memilih, jadi kepala desa ditunjuk secara acak.';
  } else {
    const top = Math.max(...ranked.map(([, c]) => c));
    const tied = ranked.filter(([, c]) => c === top).map(([j]) => getP(room, j)!);
    winner = rand(tied);
    if (tied.length > 1) note = `Suara seri (${tied.length} kandidat), pemenang diundi.`;
  }
  room.head = winner.uid;
  const result = ranked.sort((a, b) => b[1] - a[1]).map(([j, c]) => `• ${tag(getP(room, j)!)} — ${c} suara`).join('\n');
  say(room, 'all', `🎊 *KEPALA DESA TERPILIH!*\n${bar}\n${result ? result + '\n\n' : ''}${note ? note + '\n\n' : ''}👑 Selamat kepada ${tag(winner)} yang kini menjadi *Kepala Desa*! Suaramu bernilai 2x saat voting siang.\n\n🏘️ Untuk seluruh warga: *tetap waspada!* Bisa jadi dia justru serigala berbulu domba 🐺🐑`);
  wait(room, 'headDone', CFG.HEAD_DONE_MS);
}

// ---------------------------- MALAM ----------------------------
function startNight(room: Room) {
  room.night++;
  room.phase = 'night';
  Object.assign(room, { silenced: [], blackmail: [], trick: [], frame: [], illu: [], blocked: [], lastRevived: [], polls: {}, boxes: {} });
  const living = alive(room);
  const wolves = living.filter(isWolf);
  const witch = living.find((p) => p.role === 'witch');
  const witchActive = !!witch && (room.potion.heal || room.potion.poison);
  const p1 = witchActive ? CFG.NIGHT_P1_MS : CFG.NIGHT_MS;
  say(room, 'all', `🌙 *MALAM KE-${room.night} TIBA*\n${bar}\nDesa mendadak sunyi. Lampu-lampu padam, pintu dikunci rapat... Di kegelapan, sesuatu mulai bergerak. 🐾\n\n📩 Yang punya skill malam: buka tab *Aksi* dan pilih.\n😴 Yang tidak punya skill cukup tidur & berdoa.\n⏳ Waktu: *${secs(CFG.NIGHT_MS)} detik*`);

  const wolfBox = newBox(room, 'wolf');
  const wolfTargets = living.filter((p) => p.team !== 'wolf');
  for (const w of wolves) {
    const mates = wolves.filter((x) => x !== w).map((x) => x.name);
    say(room, w.uid, `🐺 *GILIRAN WEREWOLF — Malam ke-${room.night}*\nPilih 1 korban lewat tab Aksi.${mates.length ? `\nRekanmu: ${mates.join(', ')}` : ''}\n\n⚠️ Semua werewolf yang hidup harus memilih *orang yang sama*, kalau beda tidak ada yang mati.\n⏳ ${secs(p1)} detik.`);
    addPoll(room, w.uid, `🐺 Malam ${room.night}: pilih korban`, optsOf(wolfTargets), wolfBox);
  }

  const acts: NightAct[] = [];
  const ghosts = room.players.filter((p) => !p.alive && !p.left && p.role === 'phantom');
  for (const p of living.concat(ghosts)) {
    const spec = SKILLS[p.role]?.(room, p);
    if (!spec) continue;
    const boxes: Record<string, string> = {};
    for (const pl of spec.polls) boxes[pl.id] = newBox(room, 'own', { owner: p.uid });
    if (spec.pair) { room.boxes[boxes.a].other = boxes.b; room.boxes[boxes.b].other = boxes.a; }
    say(room, p.uid, `${spec.intro}\n\n⏳ ${secs(p1)} detik. Tidak memilih = tidak beraksi.`);
    for (const pl of spec.polls) addPoll(room, p.uid, `🌙 Malam ${room.night}: ${pl.title}`, pl.options, boxes[pl.id]);
    acts.push({ uid: p.uid, role: p.role, boxes });
  }
  room.nc = { acts, wolfBox, witch: witchActive ? witch!.uid : null, witchBlocked: false, cands: [], due: [], victim: null, guard: null, body: null, hip: null, arsonist: null, ignite: false, gamble: null, necro: null };
  wait(room, 'night', p1);
}

// resolusi tahap 1, lalu giliran Penyihir
function endNight(room: Room) {
  const nc = room.nc!;
  room.polls = {};
  const acts = nc.acts.map((a) => ({ ...a, p: getP(room, a.uid)! })).filter((a) => !a.p.left);
  const wolves = alive(room).filter(isWolf);
  const actOf = (role: string) => acts.find((x) => x.role === role)?.p ?? null;
  const val = (p: Player, id: string) => {
    if (room.blocked.includes(p.uid)) return undefined;
    return choiceOf(room, acts.find((a) => a.p === p)?.boxes[id], p.uid);
  };
  const dm = (p: Player, text: string) => say(room, p.uid, text);

  // 1) Phantom (roh) memblokir kemampuan target
  {
    const ph = actOf('phantom');
    const tp = ph && getP(room, val(ph, 't'));
    if (ph && tp && tp.alive) {
      room.blocked.push(tp.uid);
      ph.use.haunt = 1;
      dm(ph, `👻 Kamu menghantui *${tp.name}*. Kemampuannya diblokir malam ini.`);
      dm(tp, '👻 Sesosok roh menghantuimu semalam... *kemampuan malammu diblokir* malam ini.');
    }
  }
  // 2) Puppeteer & Swapster: pembelokan target
  let puppet: Player | null = null, puppetTo: Player | null = null, swA: Player | null = null, swB: Player | null = null;
  {
    const pp = actOf('puppeteer');
    if (pp) {
      const a = getP(room, val(pp, 'a')), b = getP(room, val(pp, 'b'));
      if (a && b && a !== b && a.alive && b.alive) { puppet = a; puppetTo = b; }
    }
    const sp = actOf('swapster');
    if (sp) {
      const a = getP(room, val(sp, 'a')), b = getP(room, val(sp, 'b'));
      if (a && b && a !== b && a.alive && b.alive) {
        swA = a; swB = b;
        sp.use.swap = nUse(sp, 'swap') + 1;
        dm(sp, `🔄 Kamu menukar aksi malam antara *${a.name}* dan *${b.name}*.`);
      }
    }
  }
  const redirect = (p: Player | null, v?: string) => {
    if (!v || v === NONE || !getP(room, v)) return v;
    let out = v;
    if (puppet && p === puppet && puppetTo) out = puppetTo.uid;
    if (swA && swB) {
      if (out === swA.uid) out = swB.uid;
      else if (out === swB.uid) out = swA.uid;
    }
    return out;
  };
  const tg = (p: Player, id = 't') => redirect(p, val(p, id));
  const visits: Record<string, string[]> = {};
  const visit = (actor: Player, t: Player) => { (visits[actor.uid] ||= []).push(t.name); };
  const act = (role: string) => {
    const a = actOf(role);
    if (!a) return null;
    const t = getP(room, tg(a));
    if (!t) return null;
    visit(a, t);
    return { a, t };
  };
  // 3) Target semua role
  const rSeer = act('seer'), rGuard = act('guard'), rBody = act('bodyguard'), rSpy = act('spy'), rIllu = act('illusionist'), rFramer = act('framer');
  const rSilence = act('silencer'), rBlack = act('blackmailer'), rTrick = act('trickster'), rThief = act('thief'), rPoison = act('poisoner'), rPlague = act('plague');
  const rHipKill = act('hipnotis'), rNecro = act('necromancer'), rAmne = act('amnesiac'), rGamb = act('gambler');
  const arsonist = actOf('arsonist');
  const arV = arsonist ? tg(arsonist) : undefined;
  if (arsonist && arV && arV !== 'ignite' && getP(room, arV)) visit(arsonist, getP(room, arV)!);
  // tebakan Gambler harus dibaca sebelum role bisa berubah di langkah 4
  const guess = rGamb ? val(rGamb.a, 'r') : undefined;

  // serangan werewolf
  let victim: Player | null = null, victimPick: Player | null = null;
  {
    const wl = wolves.filter((w) => !room.blocked.includes(w.uid));
    const picks = wl.map((w) => {
      const v = choiceOf(room, nc.wolfBox, w.uid);
      return puppet === w && puppetTo && v ? puppetTo.uid : v;
    });
    if (wl.length && picks.every(Boolean) && new Set(picks).size === 1) {
      victimPick = getP(room, picks[0]) ?? null;
      victim = getP(room, redirect(null, picks[0])) ?? null;
    }
    for (const w of wl) {
      if (victim) visit(w, victim);
      dm(w, victimPick ? `🐺 Malam selesai. Kalian sepakat menyerang *${victimPick.name}*.` : '🐺 Malam selesai. Kalian *tidak sepakat* (atau ada yang tidak memilih), jadi tidak ada korban malam ini.');
    }
  }

  // 4) Cupid, Hipnotis (rekrut), Thief, Amnesiac, penanda hari berikutnya
  {
    const cu = actOf('cupid');
    if (cu && !room.lovers) {
      const a = getP(room, val(cu, 'a')), b = getP(room, val(cu, 'b'));
      if (a && b && a !== b) {
        room.lovers = [a.uid, b.uid];
        a.lover = b.uid; b.lover = a.uid;
        dm(cu, `💘 Kamu menyatukan *${a.name}* dan *${b.name}* sebagai pasangan.`);
        for (const [x, y] of [[a, b], [b, a]]) dm(x, `💘 *KAMU JATUH CINTA!*\nPasanganmu: *${y.name}* (${roleOf(y).emoji} ${roleOf(y).name}).\nKalau salah satu dari kalian mati, yang lain ikut mati. Kalau tinggal berdua, kalian menang bersama.`);
      }
    }
    const hp = actOf('hipnotis');
    if (hp && !hp.use.recruited && val(hp, 'r') === 'yes') {
      const cands = alive(room).filter((x) => x !== hp && x.team !== 'hyp');
      if (cands.length) {
        const t = rand(cands);
        hp.use.recruited = 1;
        t.team = 'hyp';
        dm(hp, `🌀 Rekrutmen berhasil! *${t.name}* (${roleOf(t).emoji} ${roleOf(t).name}) kini berpihak padamu. Mulai malam berikutnya kamu bisa membunuh.`);
        dm(t, `🌀 Kamu *direkrut Hipnotis*: *${hp.name}*! Kamu tetap memegang role ${roleOf(t).emoji} ${roleOf(t).name}, tapi kini berpihak pada tim Hipnotis. Menangkan bersama.`);
      }
    }
    const joinWolves = (p: Player) => { if (p.team === 'wolf') for (const w of room.players) if (w !== p && w.alive && w.team === 'wolf') dm(w, `🐺 *${p.name}* kini bergabung di tim serigala sebagai ${roleOf(p).emoji} ${roleOf(p).name}.`); };
    if (rThief && rThief.t.alive && rThief.t !== rThief.a) {
      const th = rThief.a, tv = rThief.t, old = tv.role;
      assignRole(room, th, old);
      assignRole(room, tv, 'villager');
      th.use.steal = 1;
      sendRolePM(room, th, `🥷 *KAMU MENCURI ROLE ${ROLES[old].name.toUpperCase()}!*`);
      dm(tv, '🥷 Rolemu *dicuri* seseorang! Kamu kini menjadi *Warga* biasa.');
      joinWolves(th);
    }
    if (rAmne && !rAmne.t.alive && rAmne.t.role !== 'amnesiac') {
      const am = rAmne.a, old = rAmne.t.role;
      assignRole(room, am, old);
      am.use.amnesia = 1;
      sendRolePM(room, am, `🧠 *INGATANMU KEMBALI! KAMU KINI ${ROLES[old].name.toUpperCase()}*`);
      joinWolves(am);
    }
    if (rFramer) { room.frame.push(rFramer.t.uid); dm(rFramer.a, `🖼️ Kamu menjebak *${rFramer.t.name}*.`); }
    if (rIllu) { room.illu.push(rIllu.t.uid); dm(rIllu.a, `🎭 Kamu menciptakan ilusi pada *${rIllu.t.name}*.`); }
    if (rSilence) {
      room.silenced.push(rSilence.t.uid);
      dm(rSilence.a, `🤐 *${rSilence.t.name}* akan dibungkam besok.`);
      dm(rSilence.t, '🤐 Kamu *dibungkam*! Besok kamu tidak boleh bicara di grup (chat-mu dikunci).');
    }
    if (rBlack) {
      room.blackmail.push(rBlack.t.uid);
      dm(rBlack.a, `📩 *${rBlack.t.name}* tidak bisa voting besok.`);
      dm(rBlack.t, '📩 Kamu *diperas*! Kamu tidak bisa ikut voting besok.');
    }
    if (rTrick) {
      room.trick.push(rTrick.t.uid);
      rTrick.a.use.trick = nUse(rTrick.a, 'trick') + 1;
      dm(rTrick.a, `🎲 Suara *${rTrick.t.name}* di voting besok akan diacak.`);
    }
    if (rPoison) {
      rPoison.a.use.poison = nUse(rPoison.a, 'poison') + 1;
      room.pending.push({ uid: rPoison.t.uid, dieNight: room.night + 1, kind: 'poison' });
      dm(rPoison.a, `☠️ Kamu meracuni *${rPoison.t.name}*. Dia mati pada malam berikutnya.`);
      dm(rPoison.t, '☠️ Kamu merasa mual... *kamu diracun* dan akan mati pada malam berikutnya, kecuali ada yang menyembuhkanmu.');
    }
    if (rPlague) {
      rPlague.a.use.plague = 1;
      room.pending.push({ uid: rPlague.t.uid, dieNight: room.night + 2, kind: 'plague' });
      dm(rPlague.a, `🦠 Kamu menulari *${rPlague.t.name}*. Dia mati 2 malam lagi.`);
      dm(rPlague.t, '🦠 Kamu *terinfeksi penyakit mematikan*! Kamu akan mati 2 malam lagi, kecuali ada yang menyembuhkanmu.');
    }
    if (arsonist && arV && arV !== 'ignite') {
      const t = getP(room, arV);
      if (t && t.alive) { (arsonist.doused ||= []).push(t.uid); dm(arsonist, `🛢️ Kamu menyiram bensin ke *${t.name}*.`); }
    }
  }

  // 5) Hasil informasi
  const apTeam = (p: Player) => {
    if (room.frame.includes(p.uid)) return 'wolf';
    if (room.illu.includes(p.uid)) return p.team === 'wolf' ? 'village' : 'wolf';
    return p.team;
  };
  const seer = actOf('seer');
  if (seer) dm(seer, rSeer ? `🔮 *HASIL TERAWANGAN*\n${rSeer.t.name} ${apTeam(rSeer.t) === 'wolf' ? 'adalah 🐺 *WEREWOLF*!' : 'adalah ✅ *BUKAN werewolf*.'}` : '🔮 Kamu tidak menerawang siapa pun malam ini.');
  const dt = actOf('detective');
  if (dt) {
    const a = getP(room, val(dt, 'a')), b = getP(room, val(dt, 'b'));
    if (a && b && a !== b) {
      visit(dt, a); visit(dt, b);
      dm(dt, `🕵️ *HASIL PENYELIDIKAN*\n${a.name} & ${b.name} berasal dari ${apTeam(a) === apTeam(b) ? '✅ *kubu yang SAMA*' : '❌ *kubu yang BERBEDA*'}.`);
    } else dm(dt, '🕵️ Kamu tidak menyelidiki siapa pun malam ini.');
  }
  const spy = actOf('spy');
  if (spy) {
    const v = rSpy ? visits[rSpy.t.uid] || [] : [];
    dm(spy, rSpy ? `👁️ *HASIL PENGINTAIAN*\n${rSpy.t.name} ${v.length ? `semalam mengunjungi: *${uniq(v).join(', ')}*.` : 'semalam *tidak mengunjungi siapa pun*.'}` : '👁️ Kamu tidak mengintai siapa pun malam ini.');
  }
  const g = actOf('guard');
  if (g) dm(g, rGuard ? `🛡️ Kamu melindungi *${rGuard.t.name}* malam ini.` : '🛡️ Kamu tidak melindungi siapa pun malam ini.');
  const bg = actOf('bodyguard');
  if (bg) dm(bg, rBody ? `💂 Kamu menjaga *${rBody.t.name}* malam ini.` : '💂 Kamu tidak menjaga siapa pun malam ini.');
  room.lastGuard = rGuard ? rGuard.t.uid : null;

  Object.assign(nc, {
    victim: victim?.uid ?? null, guard: rGuard?.t.uid ?? null, body: rBody ? [rBody.a.uid, rBody.t.uid] : null, hip: rHipKill?.t.uid ?? null,
    arsonist: arsonist?.uid ?? null, ignite: arV === 'ignite', gamble: rGamb && guess ? [rGamb.a.uid, rGamb.t.uid, guess] : null,
    necro: rNecro ? [rNecro.a.uid, rNecro.t.uid] : null,
    due: room.pending.filter((x) => x.dieNight === room.night && getP(room, x.uid)?.alive).map((x) => x.uid),
  } satisfies Partial<NightCtx>);

  // ================= TAHAP 2: PENYIHIR =================
  const w = getP(room, nc.witch);
  if (!w || !w.alive) return resolveNight(room);
  nc.witchBlocked = room.blocked.includes(w.uid);
  nc.healBox = newBox(room, 'own', { owner: w.uid });
  nc.poisonBox = newBox(room, 'own', { owner: w.uid, noSelf: w.uid });
  nc.cands = uniq([...(victim ? [victim.uid] : []), ...nc.due]);
  const p2 = CFG.NIGHT_MS - CFG.NIGHT_P1_MS;
  if (nc.witchBlocked) dm(w, '👻 Roh menghantuimu, *kemampuanmu diblokir* malam ini.');
  else {
    dm(w, `🧪 *GILIRAN PENYIHIR — Malam ke-${room.night}*\n` +
      `Korban serangan werewolf: ${victim ? `*${victim.name}*` : '*tidak ada* (werewolf tidak sepakat)'}\n` +
      `${nc.due.length ? `Akan mati karena racun/penyakit malam ini: *${nc.due.map((u) => getP(room, u)!.name).join(', ')}*\n` : ''}` +
      `Ramuan: 💚 Penyembuh ${room.potion.heal ? '✅ ada' : '❌ habis'} | ☠️ Racun ${room.potion.poison ? '✅ ada' : '❌ habis'}\n\n` +
      `Pilih lewat tab Aksi. *Tidak memilih = tidak memakai ramuan.*\n⏳ ${secs(p2)} detik.`);
    if (room.potion.heal && nc.cands.length) addPoll(room, w.uid, '💚 Selamatkan siapa?', [...nc.cands.map((u) => ({ label: `💚 Selamatkan ${getP(room, u)!.name}`, value: u })), { label: '❌ Tidak', value: 'no' }], nc.healBox);
    if (room.potion.poison) addPoll(room, w.uid, '☠️ Racuni siapa? (kosongkan = tidak)', optsOf(others(room, w)), nc.poisonBox);
  }
  say(room, 'all', `🧪 Sesuatu mendidih di sudut desa... malam masih menyisakan *${secs(p2)} detik*.`);
  wait(room, 'witch', p2);
}

// ---------------------------- HASIL MALAM ----------------------------
function resolveNight(room: Room) {
  const nc = room.nc!;
  room.polls = {};
  const dm = (p: Player, text: string) => say(room, p.uid, text);
  const healed: string[] = [];
  let poisonedByWitch: Player | undefined;
  const w = getP(room, nc.witch);
  if (w && !nc.witchBlocked && !w.left) {
    const hv = choiceOf(room, nc.healBox, w.uid);
    if (room.potion.heal && hv && hv !== 'no' && nc.cands.includes(hv)) {
      healed.push(hv);
      room.potion.heal = false;
      dm(w, `💚 Kamu memakai *Ramuan Penyembuh* untuk ${getP(room, hv)!.name}.`);
    }
    const pt = choiceOf(room, nc.poisonBox, w.uid);
    if (room.potion.poison && pt && pt !== 'no') {
      poisonedByWitch = getP(room, pt);
      room.potion.poison = false;
      if (poisonedByWitch) dm(w, `☠️ Kamu memakai *Ramuan Racun* pada ${poisonedByWitch.name}.`);
    }
  }
  const deaths: Death[] = [];
  const addDeath = (p: Player | undefined, cause: string) => {
    if (!p || !p.alive || deaths.some((d) => d.p === p)) return;
    deaths.push({ p, cause });
  };
  const attack = (uid: string | null, cause: string) => {
    const t = getP(room, uid);
    if (!t || !t.alive || nc.guard === t.uid) return;
    const bg = getP(room, nc.body?.[0]);
    if (bg && bg.alive && nc.body![1] === t.uid && bg !== t) return addDeath(bg, 'guard');
    addDeath(t, cause);
  };
  if (nc.victim && !healed.includes(nc.victim)) attack(nc.victim, 'wolf');
  if (nc.hip) attack(nc.hip, 'hip');
  const ars = getP(room, nc.arsonist);
  if (ars && nc.ignite) {
    for (const u of ars.doused || []) addDeath(getP(room, u), 'fire');
    ars.doused = [];
  }
  if (nc.gamble) {
    const a = getP(room, nc.gamble[0])!, t = getP(room, nc.gamble[1])!, guess = nc.gamble[2];
    a.use.gamble = 1;
    if (t.role === guess) { addDeath(t, 'gamble'); dm(a, `🎰 Tebakanmu *BENAR*! ${t.name} memang ${ROLES[guess].emoji} ${ROLES[guess].name}.`); }
    else { addDeath(a, 'gamble-fail'); dm(a, '🎰 Tebakanmu *SALAH*. Kamu harus membayarnya dengan nyawamu...'); }
  }
  for (const u of nc.due) if (!healed.includes(u)) addDeath(getP(room, u), 'poison');
  room.pending = room.pending.filter((x) => x.dieNight > room.night);
  addDeath(poisonedByWitch, 'witch');
  for (const d of deaths) kill(room, d.p, d.cause);
  if (nc.necro) {
    const a = getP(room, nc.necro[0])!, t = getP(room, nc.necro[1])!;
    if (!t.alive && !t.revived && !t.left) {
      a.use.revive = 1;
      t.alive = true; t.cause = null; t.revived = true;
      room.lastRevived.push(t.uid);
      dm(a, `⚰️ Kamu menghidupkan kembali *${t.name}*.`);
      dm(t, '⚰️ Kamu *dihidupkan kembali* oleh Necromancer! Rolemu tetap sama.');
    }
  }
  const all = cascade(room, deaths);
  room.nc = null;
  morning(room, all);
}

function morning(room: Room, deaths: Death[]) {
  room.phase = 'morning';
  const revived = room.lastRevived.map((u) => getP(room, u)!);
  let text = `🌅 *PAGI TELAH TIBA — Hari ke-${room.night}*\n${bar}\nAyam berkokok, matahari mengintip dari balik bukit. Para warga keluar rumah dengan hati berdebar...\n\n`;
  if (!deaths.length) text += '🍀 *Keajaiban!* Tidak ada korban tadi malam. Entah serigala sedang tidak kompak, atau ada yang melindungi desa ini...';
  else {
    text += `😱 *Tadi malam ada korban!*\n${deaths.map(deathLine).join('\n')}\n\nJasad ${deaths.length > 1 ? 'mereka' : 'dia'} ditemukan mengenaskan. Semoga tenang di alam sana 🕯️`;
    if (room.head && deaths.some((d) => d.p.uid === room.head)) text += '\n\n👑 *Kepala Desa gugur!* Jabatan kosong, suara siapa pun kini bernilai sama.';
  }
  if (revived.length) text += `\n\n⚰️ *KEAJAIBAN!* ${revived.map(tag).join(', ')} bangkit kembali dari kubur!`;
  const pub = takePub(room);
  if (pub) text += `\n\n${pub}`;
  text += `\n\n👥 Pemain hidup: *${alive(room).length}*`;
  say(room, 'all', text);
  flushPM(room);
  room.shots = { queue: deaths.map(save), lines: [], next: 'morning', cur: null, box: '' };
  runShots(room);
}

// Hunter / Avenger memilih target setelah mati
function runShots(room: Room) {
  const s = room.shots!;
  while (s.queue.length) {
    const d = load(room, s.queue.shift()!);
    const p = d.p;
    let pool: Player[] | null = null, title = '', intro = '';
    if (p.left) continue;
    if (p.role === 'hunter') {
      pool = alive(room);
      title = '🏹 Tembak siapa?';
      intro = `🏹 *KAMU MATI, TAPI MASIH BISA MENEMBAK!*\nPilih 1 pemain yang kamu tembak lewat tab Aksi.\n⏳ ${secs(CFG.SHOT_MS)} detik. Tidak memilih = tidak menembak.`;
    } else if (p.role === 'avenger' && d.cause === 'vote') {
      const voters = (d.voters || []).filter((x) => x.alive);
      pool = voters.length ? voters : alive(room);
      title = '⚔️ Bawa siapa mati bersamamu?';
      intro = `⚔️ *BALAS DENDAM!*\nPilih 1 pemain ${voters.length ? 'yang tadi memilihmu ' : ''}untuk ikut mati lewat tab Aksi.\n⏳ ${secs(CFG.SHOT_MS)} detik. Tidak memilih = tidak membalas.`;
    }
    if (!pool || !pool.length) continue;
    s.cur = save(d);
    s.box = newBox(room, 'own', { owner: p.uid });
    say(room, 'all', `${roleOf(p).emoji} ${tag(p)} adalah *${roleOf(p).name}* dan kini sedang memilih targetnya... ⏳ ${secs(CFG.SHOT_MS)} detik.`);
    say(room, p.uid, intro);
    addPoll(room, p.uid, title, optsOf(pool), s.box);
    wait(room, 'shot', CFG.SHOT_MS);
    return;
  }
  flushPM(room);
  if (s.lines.length) say(room, 'all', s.lines.join('\n'));
  room.shots = null;
  if (checkEnd(room)) return;
  if (s.next === 'morning') startDay(room);
  else wait(room, 'pause', CFG.PAUSE_MS);
}
function endShot(room: Room) {
  const s = room.shots!;
  const d = load(room, s.cur!);
  const p = d.p;
  const target = getP(room, choiceOf(room, s.box, p.uid));
  closeBox(room, s.box);
  if (target && target.alive) {
    const cause = p.role === 'hunter' ? 'shot' : 'revenge';
    kill(room, target, cause);
    const chain = cascade(room, [{ p: target, cause }]);
    s.lines.push(`${roleOf(p).emoji} ${tag(p)} memilih ${tag(target)}!`);
    for (const c of chain) s.lines.push(deathLine(c));
    s.queue.push(...chain.map(save));
  } else s.lines.push(`${roleOf(p).emoji} ${tag(p)} tidak sempat memilih target.`);
  runShots(room);
}

// ---------------------------- SIANG & VOTING ----------------------------
function startDay(room: Room) {
  room.phase = 'day';
  const sil = room.silenced.map((u) => getP(room, u)!).filter((p) => p && p.alive);
  say(room, 'all', `☀️ *SIANG HARI — DISKUSI*\n${bar}\nSaatnya warga berkumpul di balai desa. Siapa yang bertingkah mencurigakan? Siapa yang terlalu pendiam?\n\n💬 Diskusikan dan beri argumenmu!${sil.length ? `\n\n🤐 *Dibungkam hari ini:* ${sil.map(tag).join(', ')}\nChat mereka dikunci.` : ''}\n⏳ Voting dimulai dalam *${secs(CFG.DAY_MS)} detik*.\n\n${listText(room)}`);
  wait(room, 'day', CFG.DAY_MS);
}
const voteWeight = (room: Room, p: Player) => 1 + (same(p.uid, room.head) ? 1 : 0) + (p.role === 'mayor' ? 1 : 0);
function startVote(room: Room) {
  room.phase = 'vote';
  room.boxes = {};
  const living = alive(room);
  const box = newBox(room, 'vote');
  const bm = room.blackmail.map((u) => getP(room, u)!).filter((p) => p && p.alive);
  const head = getP(room, room.head);
  say(room, 'all', `🗳️ *VOTING DIMULAI*\n${bar}\nPilih pemain yang akan *digantung* hari ini lewat tab *Aksi*.\n${head?.alive ? `👑 Suara Kepala Desa (${tag(head)}) bernilai *2x*.\n` : ''}${bm.length ? '📩 Ada pemain yang diperas dan tidak bisa memberi suara hari ini.\n' : ''}Yang paling banyak dipilih akan digantung. Kalau seri atau mayoritas memilih lewati, tidak ada yang digantung.\n⏳ Waktu: *${secs(CFG.VOTE_MS)} detik*`);
  addPoll(room, 'all', '🗳️ Siapa yang digantung hari ini?', [{ label: '⏭️ Lewati (tidak ada yang digantung)', value: 'skip' }, ...optsOf(living)], box);
  wait(room, 'vote', CFG.VOTE_MS);
}
function endVote(room: Room) {
  const box = boxOfPublicPoll(room);
  const tally = new Map<string, number>();
  const votersFor = new Map<string, Player[]>();
  let tricked = false;
  for (const p of alive(room)) {
    let v = choiceOf(room, box, p.uid);
    if (!v || (v !== 'skip' && !getP(room, v)?.alive)) continue;
    if (room.trick.includes(p.uid)) {
      const pool = alive(room).filter((x) => x !== p && x.uid !== v);
      if (pool.length) { v = rand(pool).uid; tricked = true; }
    }
    tally.set(v, (tally.get(v) || 0) + voteWeight(room, p));
    if (!votersFor.has(v)) votersFor.set(v, []);
    votersFor.get(v)!.push(p);
  }
  room.polls = {};
  const lines = [...tally].sort((a, b) => b[1] - a[1]).map(([v, c]) => `• ${v === 'skip' ? '⏭️ Lewati' : tag(getP(room, v)!)} — ${c} suara`);
  let text = `📊 *HASIL VOTING*\n${bar}\n${lines.length ? lines.join('\n') : 'Tidak ada yang memberikan suara.'}\n${tricked ? '\n🎲 Ada suara yang tampak dikacaukan seseorang...\n' : ''}\n`;
  let target: Player | undefined;
  if (tally.size) {
    const top = Math.max(...tally.values());
    const leaders = [...tally].filter(([, c]) => c === top).map(([v]) => v);
    if (leaders.length === 1 && leaders[0] !== 'skip') target = getP(room, leaders[0]);
    else if (leaders.length > 1) text += '⚖️ Suara *seri*, tidak ada yang digantung.\n';
    else text += '⏭️ Warga memilih untuk melewati voting.\n';
  }
  let deaths: Death[] = [];
  if (target) {
    kill(room, target, 'vote');
    deaths = cascade(room, [{ p: target, cause: 'vote', voters: votersFor.get(target.uid) || [] }]);
    text += `⚰️ Warga sepakat menggantung ${tag(target)}...\nDia ternyata adalah ${roleOf(target).emoji} *${roleOf(target).name}*!`;
    for (const d of deaths) if (d.p !== target) text += `\n${deathLine(d)}`;
    if (room.head && deaths.some((d) => d.p.uid === room.head)) text += '\n\n👑 Kepala Desa ikut gugur. Jabatan kosong.';
  } else if (!tally.size) text += '😶 Desa terlalu bingung hingga tidak ada yang digantung.';
  const pub = takePub(room);
  if (pub) text += `\n\n${pub}`;
  say(room, 'all', text);
  flushPM(room);
  room.shots = { queue: deaths.map(save), lines: [], next: 'vote', cur: null, box: '' };
  runShots(room);
}

// ---------------------------- SELESAI ----------------------------
function checkEnd(room: Room) {
  const side = checkWinner(room);
  if (!side) return false;
  finish(room, side);
  return true;
}
function finish(room: Room, side: string) {
  const players = room.players;
  let winners: Player[] = [];
  let title: string;
  if (side === 'wolf') { winners = players.filter((p) => p.team === 'wolf'); title = '🐺 WEREWOLF MENANG!'; }
  else if (side === 'village') { winners = players.filter((p) => p.team === 'village'); title = '🏘️ WARGA MENANG!'; }
  else if (side === 'lovers') { winners = players.filter((p) => p.lover); title = '💞 PASANGAN CUPID MENANG!'; }
  else if (side === 'hyp') { winners = players.filter((p) => p.team === 'hyp'); title = '🌀 TIM HIPNOTIS MENANG!'; }
  else if (side === 'arsonist') { winners = players.filter((p) => p.role === 'arsonist' && p.alive); title = '🔥 ARSONIST MENANG!'; }
  else title = '☠️ SEMUA PEMAIN MATI! Tidak ada pemenang.';
  const winSet = new Set([...winners, ...players.filter((p) => p.won || (p.role === 'survivor' && p.alive))]);
  const reveal = players.map((p) => `${p.no}. ${p.name} — ${roleOf(p).emoji} ${roleOf(p).name} ${p.alive ? '✅' : '💀'}`).join('\n');
  say(room, 'all', `${title}\n\n🎭 *Role semua pemain*\n${reveal}`);
  const result: Result = {
    id: `${room.code}-${room.now.toString(36)}`, startedAt: room.startedAt, endedAt: room.now, side, title, reveal, nights: room.night,
    players: players.map((p) => ({ uid: p.uid, name: p.name, role: p.role, role0: p.role0, team0: p.team0, rl: `${roleOf(p).emoji} ${roleOf(p).name}`, alive: p.alive, win: winSet.has(p) })),
  };
  room.finished = result;
  room.last = result;
  // room yang sama kembali ke lobby, siap main lagi
  room.players = players.filter((p) => !p.left);
  room.players.forEach((p, i) => { p.no = i + 1; p.alive = true; p.role = ''; p.team = ''; });
  if (!room.players.some((p) => p.uid === room.host)) room.host = room.players[0]?.uid ?? '';
  Object.assign(room, { step: 'lobby', phase: 'lobby', night: 0, endsAt: 0, head: null, polls: {}, boxes: {}, nc: null, shots: null });
}

// ---------------------------- PENGGERAK ----------------------------
const STEPS: Record<Exclude<Step, 'lobby'>, (room: Room) => void> = {
  intro: startHead, head: endHead, headDone: startNight, night: endNight, witch: resolveNight,
  shot: endShot, day: startVote, vote: endVote, pause: startNight,
};
/** Semua yang berhak memilih sudah memilih (pemilihan kepala desa & voting). */
function allVoted(room: Room) {
  if (room.step !== 'head' && room.step !== 'vote') return false;
  const box = boxOfPublicPoll(room);
  return !!box && alive(room).filter((p) => canVote(room, room.boxes[box], p)).every((p) => !!room.boxes[box].votes[p.uid]);
}
export const due = (room: Room, now: number) => room.step !== 'lobby' && (now >= room.endsAt || allVoted(room));
/** Maju paling banyak satu langkah, sehingga tiap fase tetap punya waktu penuh. */
export function tick(room: Room) {
  if (room.step !== 'lobby' && due(room, room.now)) STEPS[room.step](room);
}

// ---------------------------- LOBBY ----------------------------
export function createRoom(code: string, isPublic: boolean, now: number): Room {
  return {
    code, isPublic, host: '', round: 0, step: 'lobby', phase: 'lobby', night: 0, endsAt: 0, total: 1, startedAt: 0, players: [], head: null,
    potion: { heal: true, poison: true }, lovers: null, pending: [], pm: [], pub: [], silenced: [], blackmail: [], trick: [], frame: [], illu: [], blocked: [],
    lastRevived: [], lastDeaths: [], lastGuard: null, polls: {}, boxes: {}, seq: 0, nc: null, shots: null, music: null, last: null, now, out: [],
  };
}
export function addPlayer(room: Room, u: { id: string; name: string; avatar: string | null }) {
  if (getP(room, u.id)) return;
  room.players.push({ uid: u.id, name: u.name, avatar: u.avatar, no: room.players.length + 1, role: '', team: '', role0: '', team0: '', alive: true, use: {} });
  if (!room.host) room.host = u.id;
}
export function removePlayer(room: Room, uid: string) {
  if (room.step !== 'lobby') return;
  room.players = room.players.filter((p) => p.uid !== uid);
  room.players.forEach((p, i) => (p.no = i + 1));
  if (room.host === uid) room.host = room.players[0]?.uid ?? '';
}
/** pemain keluar saat game berjalan = dianggap mati */
export function playerExit(room: Room, uid: string) {
  const p = getP(room, uid);
  if (!p || p.left) return;
  p.left = true;
  if (!p.alive) return;
  kill(room, p, 'exit');
  const more = cascade(room, [{ p, cause: 'exit' }]).filter((d) => d.p !== p).map(deathLine);
  say(room, 'all', `🏃 ${p.name} kabur dari desa dan dianggap *mati*.\nDia ternyata ${roleOf(p).emoji} *${roleOf(p).name}*.${more.length ? '\n' + more.join('\n') : ''}`);
  flushPM(room);
  checkEnd(room);
}

// ---------------------------- TAMPILAN PER PEMAIN ----------------------------
export function viewOf(room: Room, uid: string, online: (uid: string) => boolean) {
  const play = playing(room);
  const me = getP(room, uid)!;
  const players = room.players.map((x) => {
    const show = play && !!x.role && (!x.alive || x === me);
    return {
      uid: x.uid, no: x.no, name: x.name, avatar: x.avatar, alive: x.alive, online: online(x.uid), left: !!x.left,
      role: show ? x.role : undefined, rl: show ? `${ROLES[x.role].emoji} ${ROLES[x.role].name}` : undefined, cause: !x.alive ? x.cause : undefined,
    };
  });
  const base = {
    code: room.code, isPublic: room.isPublic, round: room.round, state: play ? 'play' as const : 'lobby' as const, phase: room.phase, night: room.night,
    endsAt: room.endsAt, total: room.total, now: room.now, host: room.host, head: room.head, min: CFG.MIN, max: CFG.MAX, aliveN: alive(room).length,
    players, music: room.music, last: room.last,
  };
  if (!play || !me.role) return { ...base, me: null, channels: [], polls: [] };
  const r = ROLES[me.role];
  const chs = [{ id: 'main', label: '🏘️ Desa' }];
  if (me.team === 'wolf') chs.push({ id: 'wolf', label: '🐺 Serigala' });
  if (me.team === 'hyp') chs.push({ id: 'hyp', label: '🌀 Hipnotis' });
  if (me.lover) chs.push({ id: 'lovers', label: '💘 Pasangan' });
  if (!me.alive) chs.push({ id: 'dead', label: '💀 Arwah' });
  return {
    ...base,
    me: {
      uid, alive: me.alive, role: me.role, roleName: r.name, team: TEAM_NAME[me.team], desc: r.desc,
      mates: me.team === 'wolf' ? room.players.filter((w) => w !== me && w.team === 'wolf').map((w) => ({ name: w.name, role: ROLES[w.role].name })) : [],
      target: me.role === 'executioner' && me.target ? getP(room, me.target)?.name : undefined,
      lover: me.lover ? getP(room, me.lover)?.name : undefined,
      potion: me.role === 'witch' ? room.potion : undefined,
    },
    channels: chs.map((c) => ({ ...c, open: canChat(room, me, c.id) })),
    polls: Object.values(room.polls).filter((q) => q.to === 'all' || q.to === uid).map((q) => {
      const votes = room.boxes[q.ballot].votes;
      return {
        id: q.id, title: q.title, options: q.options, pub: q.to === 'all', my: votes[uid]?.value ?? null,
        votes: q.to === 'all' ? Object.entries(votes).map(([v, x]) => ({ who: getP(room, v)?.name ?? '?', value: x.value })) : [],
      };
    }),
  };
}
export type View = ReturnType<typeof viewOf>;
