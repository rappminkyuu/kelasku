-- Username terpisah dari nama. Jalankan sekali di Supabase SQL Editor.
alter table users add column if not exists username text;

with base as (
  select id, created_at,
    case when length(b) < 3 then left(b || '_id', 16) else b end as b
  from (
    select id, created_at,
      left(coalesce(nullif(trim(both '_' from regexp_replace(lower(name), '[^a-z0-9]+', '_', 'g')), ''), 'user'), 16) as b
    from users where username is null
  ) t
), ranked as (
  select id, b, row_number() over (partition by b order by created_at, id) as rn from base
)
update users u
set username = case when r.rn = 1 then r.b else left(r.b, 16) || r.rn end
from ranked r
where u.id = r.id;

create unique index if not exists users_username_uq on users (lower(username));
