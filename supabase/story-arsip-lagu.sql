-- Arsip story yang dihapus + lagu di story
alter table stories add column if not exists deleted_at bigint;
alter table stories add column if not exists music jsonb;
