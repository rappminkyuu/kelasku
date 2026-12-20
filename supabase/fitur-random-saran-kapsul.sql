-- Opsional: aplikasi membuat semua ini otomatis saat dibuka (src/lib/extras.ts). Jalankan manual hanya kalau mau.
alter table posts add column if not exists expires_at bigint;
alter table posts add column if not exists album text;
alter table posts add column if not exists hidden boolean not null default false;
create table if not exists post_reactions (post_id text not null references posts(id) on delete cascade, user_id text not null references users(id) on delete cascade, emoji text not null, created_at bigint not null, primary key (post_id, user_id));
create table if not exists post_reports (post_id text not null references posts(id) on delete cascade, user_id text not null references users(id) on delete cascade, created_at bigint not null, primary key (post_id, user_id));
create table if not exists saran (id text primary key, text text not null, created_at bigint not null);
create table if not exists kapsul (id text primary key, author_id text not null references users(id) on delete cascade, text text not null default '', media_file text, media_w int, media_h int, open_at bigint not null, created_at bigint not null);
alter table post_reactions enable row level security;
alter table post_reports enable row level security;
alter table saran enable row level security;
alter table kapsul enable row level security;
