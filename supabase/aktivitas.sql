-- Opsional: aplikasi membuat tabel ini otomatis saat dibuka (src/lib/activity.ts). Jalankan manual hanya kalau mau.
alter table users add column if not exists activity_read_at bigint not null default 0;
create table if not exists activities (
  id text primary key,
  recipient_id text not null references users(id) on delete cascade,
  actor_id text references users(id) on delete cascade,
  guest boolean not null default false,
  kind text not null check (kind in ('like','repost','share','comment','reply','like_repost','repost_same','follow')),
  post_id text references posts(id) on delete cascade,
  comment_id text references comments(id) on delete cascade,
  text text not null default '',
  created_at bigint not null
);
create index if not exists activities_recipient_idx on activities (recipient_id, created_at desc);
create index if not exists activities_lookup_idx on activities (actor_id, post_id, kind);
alter table activities enable row level security;
