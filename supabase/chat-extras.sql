-- Hapus pesan (untuk semua / untuk saya) + Identitas Rahasia di grup. Aman dijalankan ulang.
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
