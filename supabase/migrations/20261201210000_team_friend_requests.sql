-- Friend requests for people outside a sponsor's direct team.
-- Run this once in the Supabase SQL editor.

create table if not exists public.team_friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_member_id uuid not null references public.team_members(id) on delete cascade,
  to_member_id uuid not null references public.team_members(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint team_friend_requests_distinct check (from_member_id <> to_member_id),
  constraint team_friend_requests_pair unique (from_member_id, to_member_id)
);

alter table public.team_friend_requests enable row level security;

drop policy if exists team_friend_requests_select on public.team_friend_requests;
create policy team_friend_requests_select
  on public.team_friend_requests
  for select
  to authenticated
  using (
    from_member_id in (select id from public.team_members where user_id = auth.uid())
    or to_member_id in (select id from public.team_members where user_id = auth.uid())
  );

grant select on public.team_friend_requests to authenticated;
