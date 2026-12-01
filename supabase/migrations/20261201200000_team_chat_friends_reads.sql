-- Let any active teammate be added as a friend, and remember what each person has already read.
-- Run this once in the Supabase SQL editor.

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
      from public.team_members other
      where other.id = case
          when team_chats.member_a = team_chats.created_by then team_chats.member_b
          else team_chats.member_a
        end
        and other.access_removed_at is null
        and other.id <> team_chats.created_by
    )
  );

create table if not exists public.team_chat_reads (
  chat_id uuid not null references public.team_chats(id) on delete cascade,
  member_id uuid not null references public.team_members(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (chat_id, member_id)
);

alter table public.team_chat_reads enable row level security;

drop policy if exists team_chat_reads_select on public.team_chat_reads;
create policy team_chat_reads_select
  on public.team_chat_reads
  for select
  to authenticated
  using (
    member_id in (select id from public.team_members where user_id = auth.uid())
  );

drop policy if exists team_chat_reads_insert on public.team_chat_reads;
create policy team_chat_reads_insert
  on public.team_chat_reads
  for insert
  to authenticated
  with check (
    member_id in (select id from public.team_members where user_id = auth.uid())
    and public.is_chat_member(chat_id)
  );

drop policy if exists team_chat_reads_update on public.team_chat_reads;
create policy team_chat_reads_update
  on public.team_chat_reads
  for update
  to authenticated
  using (
    member_id in (select id from public.team_members where user_id = auth.uid())
  )
  with check (
    member_id in (select id from public.team_members where user_id = auth.uid())
    and public.is_chat_member(chat_id)
  );

grant select, insert, update on public.team_chat_reads to authenticated;
