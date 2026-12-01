-- Private chat between a sponsor and someone on their team.
-- Run this once in the Supabase SQL editor.

create table if not exists public.team_chats (
  id uuid primary key default gen_random_uuid(),
  member_a uuid not null references public.team_members(id) on delete cascade,
  member_b uuid not null references public.team_members(id) on delete cascade,
  created_by uuid not null references public.team_members(id),
  created_at timestamptz not null default now(),
  constraint team_chats_distinct check (member_a <> member_b),
  constraint team_chats_ordered check (member_a < member_b),
  constraint team_chats_pair unique (member_a, member_b)
);

create table if not exists public.team_chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.team_chats(id) on delete cascade,
  sender_id uuid not null references public.team_members(id),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists team_chat_messages_chat_idx
  on public.team_chat_messages (chat_id, created_at);

alter table public.team_chats enable row level security;
alter table public.team_chat_messages enable row level security;

create or replace function public.is_chat_member(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.team_chats c
    join public.team_members me on me.user_id = auth.uid()
    where c.id = target
      and me.access_removed_at is null
      and (c.member_a = me.id or c.member_b = me.id)
  );
$$;

drop policy if exists team_chats_select on public.team_chats;
create policy team_chats_select
  on public.team_chats
  for select
  to authenticated
  using (
    member_a in (select id from public.team_members where user_id = auth.uid())
    or member_b in (select id from public.team_members where user_id = auth.uid())
  );

drop policy if exists team_chats_insert on public.team_chats;
create policy team_chats_insert
  on public.team_chats
  for insert
  to authenticated
  with check (
    team_chats.created_by in (
      select id from public.team_members
      where user_id = auth.uid() and access_removed_at is null
    )
    and (team_chats.member_a = team_chats.created_by or team_chats.member_b = team_chats.created_by)
    and exists (
      select 1
      from public.team_members me
      join public.team_members other
        on other.id = case when team_chats.member_a = me.id then team_chats.member_b else team_chats.member_a end
      where me.id = team_chats.created_by
        and other.access_removed_at is null
        and (other.sponsor_id = me.id or me.sponsor_id = other.id)
    )
  );

drop policy if exists team_chat_messages_select on public.team_chat_messages;
create policy team_chat_messages_select
  on public.team_chat_messages
  for select
  to authenticated
  using (public.is_chat_member(chat_id));

drop policy if exists team_chat_messages_insert on public.team_chat_messages;
create policy team_chat_messages_insert
  on public.team_chat_messages
  for insert
  to authenticated
  with check (
    public.is_chat_member(chat_id)
    and sender_id in (select id from public.team_members where user_id = auth.uid())
    and char_length(btrim(body)) between 1 and 2000
  );

grant select, insert on public.team_chats to authenticated;
grant select, insert on public.team_chat_messages to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.team_chat_messages;
    exception
      when duplicate_object then null;
      when others then
        if sqlerrm ilike '%already member%' then null;
        else raise;
        end if;
    end;
  end if;
end $$;
