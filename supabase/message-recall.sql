-- Opsional: aplikasi menambahkan kolom ini otomatis (src/lib/chatExtras.ts).
alter table messages add column if not exists edited_at bigint;
