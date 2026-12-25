create table if not exists users (
  id text primary key,
  role text not null check (role in ('admin','student')),
  name text not null,
  bio text not null default '',
  avatar text,
  cover text,
  pin_hash text not null,
  created_at bigint not null
);
create unique index if not exists users_name_uq on users (lower(name));

create table if not exists posts (
  id text primary key,
  author_id text not null references users(id) on delete cascade,
  text text not null default '',
  media_type text check (media_type in ('image','video')),
  media_file text,
  media_w int,
  media_h int,
  created_at bigint not null,
  space text not null default 'feed' check (space in ('feed','random'))
);
create index if not exists posts_space_created_idx on posts (space, created_at desc);
create index if not exists posts_created_idx on posts (created_at desc);
create index if not exists posts_author_idx on posts (author_id, created_at desc);
alter table posts add column if not exists space text not null default 'feed';
create index if not exists posts_space_created_idx on posts (space, created_at desc);

create table if not exists post_likes (
  post_id text not null references posts(id) on delete cascade,
  user_id text not null,
  primary key (post_id, user_id)
);

create table if not exists polls (
  post_id text primary key references posts(id) on delete cascade,
  ends_at bigint not null
);
create table if not exists poll_options (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  label text not null,
  position int not null
);
create index if not exists poll_options_post_idx on poll_options (post_id, position);
create table if not exists poll_votes (
  post_id text not null references posts(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  option_id text not null references poll_options(id) on delete cascade,
  primary key (post_id, user_id)
);

create table if not exists comments (
  id text primary key,
  post_id text not null references posts(id) on delete cascade,
  parent_id text references comments(id) on delete cascade,
  author_id text not null,
  guest boolean not null default false,
  text text not null,
  created_at bigint not null
);
create index if not exists comments_post_idx on comments (post_id, created_at);
create index if not exists comments_author_idx on comments (author_id);
create table if not exists comment_likes (
  comment_id text not null references comments(id) on delete cascade,
  user_id text not null,
  primary key (comment_id, user_id)
);

create table if not exists reposts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  post_id text references posts(id) on delete cascade,
  comment_id text references comments(id) on delete cascade,
  created_at bigint not null,
  check ((post_id is null) <> (comment_id is null))
);
create unique index if not exists reposts_post_uq on reposts (user_id, post_id) where post_id is not null;
create unique index if not exists reposts_comment_uq on reposts (user_id, comment_id) where comment_id is not null;

create table if not exists follows (
  follower_id text not null references users(id) on delete cascade,
  followee_id text not null references users(id) on delete cascade,
  created_at bigint not null,
  primary key (follower_id, followee_id)
);
create index if not exists follows_followee_idx on follows (followee_id);

create table if not exists chats (
  id text primary key,
  kind text not null check (kind in ('dm','group')),
  name text not null default '',
  creator_id text not null,
  created_at bigint not null,
  updated_at bigint not null
);
create table if not exists chat_members (
  chat_id text not null references chats(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  joined_at bigint not null,
  read_at bigint not null,
  primary key (chat_id, user_id)
);
create index if not exists chat_members_user_idx on chat_members (user_id);
create table if not exists messages (
  id text primary key,
  chat_id text not null references chats(id) on delete cascade,
  sender_id text not null,
  text text not null default '',
  system boolean not null default false,
  media_type text check (media_type in ('image','video')),
  media_file text,
  media_w int,
  media_h int,
  created_at bigint not null
);
create index if not exists messages_chat_idx on messages (chat_id, created_at);

-- Galeri poster film RPL 1
create table if not exists films (
  id text primary key,
  author_id text not null references users(id) on delete cascade,
  title text not null,
  description text not null default '',
  poster_file text not null,
  poster_w int,
  poster_h int,
  created_at bigint not null
);
create index if not exists films_created_idx on films (created_at desc);
create table if not exists film_favorites (
  film_id text not null references films(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at bigint not null,
  primary key (film_id, user_id)
);
create index if not exists film_favorites_user_idx on film_favorites (user_id, created_at desc);
-- Pemeran film (siswa terdaftar)
create table if not exists film_cast (
  film_id text not null references films(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at bigint not null,
  primary key (film_id, user_id)
);
create index if not exists film_cast_user_idx on film_cast (user_id);
create table if not exists film_comments (
  id text primary key,
  film_id text not null references films(id) on delete cascade,
  author_id text not null,
  guest boolean not null default false,
  text text not null,
  created_at bigint not null
);
create index if not exists film_comments_film_idx on film_comments (film_id, created_at);
create index if not exists film_comments_author_idx on film_comments (author_id);

-- Saluran (satu arah, seperti saluran WhatsApp). Pesan sengaja TANPA kolom pengirim: anonim.
create table if not exists channels (
  id text primary key,
  name text not null,
  description text not null default '',
  created_at bigint not null,
  updated_at bigint not null
);
create table if not exists channel_members (
  channel_id text not null references channels(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  role text not null check (role in ('admin','follower')),
  joined_at bigint not null,
  primary key (channel_id, user_id)
);
create index if not exists channel_members_user_idx on channel_members (user_id);
create table if not exists channel_messages (
  id text primary key,
  channel_id text not null references channels(id) on delete cascade,
  text text not null default '',
  media_type text check (media_type in ('image','video')),
  media_file text,
  media_w int,
  media_h int,
  created_at bigint not null
);
create index if not exists channel_messages_idx on channel_messages (channel_id, created_at);

-- Foto profil grup & saluran (nama file di R2, opsional)
alter table chats add column if not exists avatar text;
alter table films add column if not exists poster_thumb text;
alter table channels add column if not exists avatar text;

-- Story (hilang dari beranda setelah 24 jam, tetap tersimpan di arsip pemiliknya)
create table if not exists stories (
  id text primary key,
  author_id text not null references users(id) on delete cascade,
  text text not null default '',
  media_type text not null check (media_type in ('image','video')),
  media_file text not null,
  media_w int,
  media_h int,
  created_at bigint not null
);
create index if not exists stories_author_idx on stories (author_id, created_at desc);
create index if not exists stories_created_idx on stories (created_at desc);
create table if not exists story_views (
  story_id text not null references stories(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  viewed_at bigint not null,
  primary key (story_id, user_id)
);
create table if not exists story_likes (
  story_id text not null references stories(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at bigint not null,
  primary key (story_id, user_id)
);
alter table stories enable row level security;
alter table story_views enable row level security;
alter table story_likes enable row level security;

-- Stiker (koleksi pribadi, gambar 512x512 WebP/PNG di R2) dan pesan stiker
create table if not exists stickers (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  file text not null,
  created_at bigint not null
);
create unique index if not exists stickers_owner_file_uq on stickers (owner_id, file);
create index if not exists stickers_owner_idx on stickers (owner_id, created_at desc);
alter table stickers enable row level security;
alter table messages add column if not exists sticker text;

-- Semua akses lewat server. Blokir akses langsung lewat API publik Supabase.
alter table users enable row level security;
alter table posts enable row level security;
alter table post_likes enable row level security;
alter table polls enable row level security;
alter table poll_options enable row level security;
alter table poll_votes enable row level security;
alter table comments enable row level security;
alter table comment_likes enable row level security;
alter table reposts enable row level security;
alter table follows enable row level security;
alter table chats enable row level security;
alter table chat_members enable row level security;
alter table messages enable row level security;
alter table films enable row level security;
alter table film_favorites enable row level security;
alter table film_comments enable row level security;
alter table channels enable row level security;
alter table channel_members enable row level security;
alter table channel_messages enable row level security;

-- Token notifikasi push (FCM), satu baris per perangkat. Akun dihapus -> token ikut terhapus.
create table if not exists push_tokens (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  created_at bigint not null,
  updated_at bigint not null
);
create index if not exists push_tokens_user_idx on push_tokens (user_id);
alter table push_tokens enable row level security;

-- Balas pesan (kutipan) dan reaksi emoji di chat. Satu orang satu reaksi per pesan (seperti WhatsApp).
alter table messages add column if not exists reply_to text references messages(id) on delete set null;
create table if not exists message_reactions (
  message_id text not null references messages(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  emoji text not null,
  created_at bigint not null,
  primary key (message_id, user_id)
);
create index if not exists message_reactions_msg_idx on message_reactions (message_id);
alter table message_reactions enable row level security;

-- Pesan suara (voice note) di chat: tipe media 'audio', durasi (ms) dan bentuk gelombang (string base36, 1 karakter per batang)
alter table messages add column if not exists media_dur int;
alter table messages add column if not exists media_wave text;
alter table messages drop constraint if exists messages_media_type_check;
alter table messages add constraint messages_media_type_check check (media_type in ('image','video','audio'));

-- Status online, terakhir dilihat, dan indikator sedang mengetik
alter table users add column if not exists last_seen bigint not null default 0;
alter table users add column if not exists online_until bigint not null default 0;
alter table chat_members add column if not exists typing_until bigint not null default 0;

-- Reaksi emoji story dan balasan story lewat DM
alter table story_likes add column if not exists emoji text not null default '❤️';
alter table messages add column if not exists story_id text;

-- Stiker di saluran dan komentar
alter table channel_messages add column if not exists sticker text;
alter table comments add column if not exists sticker text;
alter table film_comments add column if not exists sticker text;

-- Papan tugas, jadwal pelajaran, pengingat PR
alter table users add column if not exists is_leader boolean not null default false;
create table if not exists tasks (
  id text primary key, subject text not null, title text not null, note text not null default '',
  due_at bigint not null, reminded int not null default 0, created_by text not null, created_at bigint not null
);
create table if not exists task_done (
  task_id text not null references tasks(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  primary key (task_id, user_id)
);
alter table tasks enable row level security;
alter table task_done enable row level security;

-- Galeri memakai tabel yang sama dengan film
alter table films add column if not exists kind text not null default 'film';
-- Data induk siswa (hanya admin yang mengubah). Aplikasi juga menambahkannya otomatis.
alter table users add column if not exists birth_date date;
alter table users add column if not exists birth_place text;
alter table users add column if not exists gender text;
alter table users add column if not exists nis text;
alter table users add column if not exists nisn text;

-- Tongkrongan cowo/cewe: grup tetap, anggotanya otomatis dari users.gender. Aplikasi juga menambahkannya otomatis.
alter table chats add column if not exists hangout text;

-- Bagikan video/postingan ke obrolan (seperti TikTok). Aplikasi juga menambahkannya otomatis.
alter table messages add column if not exists shared_post_id text references posts(id) on delete set null;

-- RANDOM PICTURE: pengelompokan album & foto sementara (otomatis hilang). Aplikasi juga menambahkannya otomatis.
alter table posts add column if not exists album text;
alter table posts add column if not exists expires_at bigint;
create index if not exists posts_album_idx on posts (album) where album is not null;
create index if not exists posts_expires_idx on posts (expires_at) where expires_at is not null;

-- Hapus pesan (untuk semua / untuk saya) + Identitas Rahasia di grup (juga di supabase/chat-extras.sql)
alter table messages add column if not exists deleted_at bigint;
alter table messages add column if not exists alias text;
alter table chat_members add column if not exists alias text;
alter table chat_members add column if not exists typing_as text;
create table if not exists message_hidden (
  message_id text not null references messages(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  created_at bigint not null,
  primary key (message_id, user_id)
);
create index if not exists message_hidden_user_idx on message_hidden (user_id);
alter table message_hidden enable row level security;

-- Arsip story yang dihapus + lagu di story
alter table stories add column if not exists deleted_at bigint;
alter table stories add column if not exists music jsonb;
