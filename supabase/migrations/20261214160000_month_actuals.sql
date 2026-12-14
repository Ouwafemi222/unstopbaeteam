-- Monthly pages, gigs, Fiverr, and outside income.
-- Run this once in the Supabase SQL editor.
-- The 2026 rows are attached to the team profile for oluwafemipeter14@gmail.com.

create table if not exists public.member_month_actuals (
  id uuid primary key default gen_random_uuid(),
  team_member_id uuid not null references public.team_members(id) on delete cascade,
  year_month text not null,
  book_pages integer not null default 0,
  gigs_written integer not null default 0,
  fiverr_net numeric not null default 0,
  outside_income numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_member_id, year_month)
);

alter table public.member_month_actuals enable row level security;

drop policy if exists "month actuals select" on public.member_month_actuals;
create policy "month actuals select"
on public.member_month_actuals
for select
to authenticated
using (true);

grant select on public.member_month_actuals to authenticated;

with me as (
  select tm.id
  from public.team_members tm
  left join auth.users u on u.id = tm.user_id
  where lower(coalesce(tm.email, '')) = 'oluwafemipeter14@gmail.com'
     or lower(coalesce(u.email, '')) = 'oluwafemipeter14@gmail.com'
  limit 1
)
insert into public.member_month_actuals (
  team_member_id, year_month, book_pages, gigs_written, fiverr_net, outside_income
)
select me.id, v.year_month, v.book_pages, v.gigs_written, v.fiverr_net, v.outside_income
from me
cross join (
  values
    ('2026-01', 3, 3, 0, 200),
    ('2026-02', 2, 24, 0, 0),
    ('2026-03', 3, 7, 0, 0),
    ('2026-04', 113, 7, 0, 0),
    ('2026-05', 24, 12, 240, 0),
    ('2026-06', 33, 20, 200, 0),
    ('2026-07', 53, 2, 1260, 0),
    ('2026-08', 60, 2, 160, 0),
    ('2026-09', 71, 13, 240, 744),
    ('2026-10', 34, 5, 0, 0),
    ('2026-11', 17, 5, 0, 0),
    ('2026-12', 0, 0, 0, 0)
) as v(year_month, book_pages, gigs_written, fiverr_net, outside_income)
on conflict (team_member_id, year_month) do update set
  book_pages = excluded.book_pages,
  gigs_written = excluded.gigs_written,
  fiverr_net = excluded.fiverr_net,
  outside_income = excluded.outside_income,
  updated_at = now();
