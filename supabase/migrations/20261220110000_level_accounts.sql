-- Monthly level record for an account after it has been opened.
-- Run this once in the Supabase SQL editor.

create table if not exists public.account_month_records (
  id uuid primary key default gen_random_uuid(),
  fiverr_account_id uuid not null references public.fiverr_accounts(id) on delete cascade,
  team_member_id uuid not null references public.team_members(id) on delete cascade,
  year_month text not null,
  account_name text not null default '',
  seller_level text not null default 'new_seller',
  orders_completed integer not null default 0,
  orders_cancelled integer not null default 0,
  review_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (fiverr_account_id, year_month),
  constraint account_month_records_level_check
    check (seller_level in ('new_seller', 'level_1', 'level_2', 'top_rated')),
  constraint account_month_records_month_check
    check (year_month ~ '^[0-9]{4}-[0-9]{2}$')
);

create table if not exists public.account_month_evidence (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.account_month_records(id) on delete cascade,
  kind text not null check (kind in ('completed', 'cancelled', 'review')),
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists account_month_records_member_idx
  on public.account_month_records (team_member_id, year_month);

create index if not exists account_month_evidence_record_idx
  on public.account_month_evidence (record_id, kind);

alter table public.account_month_records enable row level security;
alter table public.account_month_evidence enable row level security;

drop policy if exists "month records select" on public.account_month_records;
create policy "month records select"
on public.account_month_records
for select
to authenticated
using (true);

drop policy if exists "month records write" on public.account_month_records;
create policy "month records write"
on public.account_month_records
for all
to authenticated
using (
  public.is_super_admin()
  or team_member_id in (select id from public.team_members where user_id = auth.uid())
)
with check (
  public.is_super_admin()
  or team_member_id in (select id from public.team_members where user_id = auth.uid())
);

drop policy if exists "month evidence select" on public.account_month_evidence;
create policy "month evidence select"
on public.account_month_evidence
for select
to authenticated
using (true);

drop policy if exists "month evidence write" on public.account_month_evidence;
create policy "month evidence write"
on public.account_month_evidence
for all
to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1
    from public.account_month_records r
    join public.team_members tm on tm.id = r.team_member_id
    where r.id = account_month_evidence.record_id
      and tm.user_id = auth.uid()
  )
)
with check (
  public.is_super_admin()
  or exists (
    select 1
    from public.account_month_records r
    join public.team_members tm on tm.id = r.team_member_id
    where r.id = account_month_evidence.record_id
      and tm.user_id = auth.uid()
  )
);

grant select, insert, update, delete on public.account_month_records to authenticated;
grant select, insert, update, delete on public.account_month_evidence to authenticated;

drop policy if exists "level shots insert" on storage.objects;
create policy "level shots insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'attachments'
  and split_part(name, '/', 1) = 'level-accounts'
);

drop policy if exists "level shots select" on storage.objects;
create policy "level shots select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'attachments'
  and split_part(name, '/', 1) = 'level-accounts'
);
