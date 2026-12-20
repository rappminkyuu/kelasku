import { sql } from './db';
import { castOf, ensureFilmCast } from './filmCast';
import { GONE, rowUser, userCols } from './queries';
import type { Media, PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_FILM_TITLE = 80;
export const MAX_FILM_DESC = 500;
export const MAX_FILM_COMMENT = 280;

export type FilmKind = 'film' | 'galeri';
export interface FilmView {
  kind: FilmKind;
  id: string;
  title: string;
  description: string;
  poster: Media;
  /** Gambar kecil (untuk kisi Galeri). null = foto lama, pakai poster asli. */
  thumb: string | null;
  createdAt: number;
  author: PublicUser;
  favCount: number;
  favorited: boolean;
  commentCount: number;
  /** Hanya siswa/admin yang bisa menjadikan film favorit. */
  canFavorite: boolean;
  canDelete: boolean;
  /** Siswa yang memerankan film ini (dipilih dari siswa terdaftar). */
  cast: PublicUser[];
}
export interface FilmCommentView {
  id: string;
  text: string;
  sticker: string | null;
  createdAt: number;
  author: PublicUser;
  canDelete: boolean;
}

const SOMEONE: PublicUser = { id: 'guest', role: 'guest', name: 'Someone', bio: '', avatar: null, cover: null };

async function selectFilms(me: PublicUser, o: { id?: string; favoriteOf?: string; actedBy?: string; kind?: FilmKind }): Promise<FilmView[]> {
  if (o.actedBy) await ensureFilmCast();
  const rows = await sql<Row[]>`
    select f.id, f.kind, f.title, f.description, f.author_id, f.poster_file, f.poster_w, f.poster_h, f.poster_thumb, f.created_at, ${userCols()},
      (select count(*) from film_favorites x where x.film_id = f.id)::int as fav_count,
      exists(select 1 from film_favorites x where x.film_id = f.id and x.user_id = ${me.id}) as favorited,
      (select count(*) from film_comments x where x.film_id = f.id)::int as comment_count
    from films f
    left join users u on u.id = f.author_id
    ${o.favoriteOf ? sql`join film_favorites mine on mine.film_id = f.id and mine.user_id = ${o.favoriteOf}` : sql``}
    ${o.actedBy ? sql`join film_cast played on played.film_id = f.id and played.user_id = ${o.actedBy}` : sql``}
    where true ${o.id ? sql`and f.id = ${o.id}` : sql``} ${o.kind ? sql`and f.kind = ${o.kind}` : sql``}
    order by ${o.favoriteOf ? sql`mine.created_at` : sql`f.created_at`} desc
    limit 200`;
  const cast = await castOf(rows.map((r) => r.id as string));
  return rows.map((r): FilmView => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    description: r.description,
    poster: { type: 'image', file: r.posterFile, w: r.posterW ?? undefined, h: r.posterH ?? undefined },
    thumb: r.posterThumb ?? null,
    createdAt: r.createdAt,
    author: rowUser(r),
    favCount: r.favCount,
    favorited: r.favorited,
    commentCount: r.commentCount,
    canFavorite: me.role !== 'guest',
    canDelete: me.role === 'admin' || r.authorId === me.id,
    cast: cast.get(r.id) ?? [],
  }));
}

export const listFilms = (me: PublicUser, kind: FilmKind = 'film') => selectFilms(me, { kind });
/** Film yang dijadikan favorit (diposting ulang) oleh satu pengguna, terbaru dulu. */
export const listFavoriteFilms = (me: PublicUser, userId: string) => selectFilms(me, { favoriteOf: userId });

/** Film yang diperankan satu siswa, terbaru dulu. */
export const listActedFilms = (me: PublicUser, userId: string) => selectFilms(me, { actedBy: userId, kind: 'film' });

export async function getFilm(me: PublicUser, id: string) {
  const [film] = await selectFilms(me, { id });
  if (!film) return null;
  const rows = await sql<Row[]>`
    select c.id, c.author_id, c.guest, c.text, c.sticker, c.created_at, ${userCols()}
    from film_comments c left join users u on u.id = c.author_id and not c.guest
    where c.film_id = ${id} order by c.created_at`;
  const comments = rows.map((r): FilmCommentView => ({
    id: r.id,
    text: r.text,
    sticker: r.sticker ?? null,
    createdAt: r.createdAt,
    author: r.guest ? SOMEONE : r.uId ? rowUser(r) : GONE,
    canDelete: me.role === 'admin' || r.authorId === me.id,
  }));
  return { film, comments };
}