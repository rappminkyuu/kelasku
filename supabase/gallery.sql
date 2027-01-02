-- Galeri: nama acara dan tag orang (dibuat otomatis oleh app; file ini untuk dijalankan manual bila perlu).
alter table films add column if not exists album text;
create table if not exists film_tags (
  film_id text not null references films(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  tagged_by text not null,
  primary key (film_id, user_id));
alter table film_tags enable row level security;
