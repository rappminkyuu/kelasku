-- Jalankan SEKALI setelah deploy. Ganti DOMAIN dan RAHASIA (sama dengan env CRON_SECRET).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('pengingat-pr', '*/10 * * * *', $$
  select net.http_get(url := 'https://DOMAIN/api/cron/reminders', headers := '{"Authorization":"Bearer RAHASIA"}'::jsonb);
$$);
