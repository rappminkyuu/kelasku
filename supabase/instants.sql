-- Foto instant. Tidak wajib dijalankan manual: aplikasi membuat tabel ini sendiri saat pertama dipakai.
create table if not exists instants (
  id text primary key,
  author_id text not null references users(id) on delete cascade,
  caption text not null default '',
  file text not null,
  created_at bigint not null
);
create index if not exists instants_author_idx on instants (author_id, created_at desc);
create index if not exists instants_created_idx on instants (created_at desc);
create table if not exists instant_views (
  instant_id text not null references instants(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  viewed_at bigint not null,
  primary key (instant_id, user_id)
);
create table if not exists instant_reactions (
  instant_id text not null references instants(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  emoji text not null,
  created_at bigint not null,
  shown boolean not null default false,
  primary key (instant_id, user_id, emoji)
);
create table if not exists instant_comments (
  id text primary key,
  instant_id text not null references instants(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  text text not null,
  created_at bigint not null
);
create index if not exists instant_comments_idx on instant_comments (instant_id, created_at);
alter table instants enable row level security;
alter table instant_views enable row level security;
alter table instant_reactions enable row level security;
alter table instant_comments enable row level security;
