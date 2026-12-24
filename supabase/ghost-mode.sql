-- Opsional: aplikasi menambahkan kolom ini otomatis (src/lib/ghost.ts). Jalankan manual hanya kalau mau.
alter table users add column if not exists ghost_mode boolean not null default false;
alter table story_views add column if not exists ghost boolean not null default false;
