-- Reply, react, pin, star, and report on team chat messages.
-- Run this once in the Supabase SQL editor.

alter table public.team_chat_messages
  add column if not exists reply_to uuid references public.team_chat_messages(id) on delete set null,
  add column if not exists pinned_at timestamptz;

create table if not exists public.team_chat_reactions (
  message_id uuid not null references public.team_chat_messages(id) on delete cascade,
  member_id uuid not null references public.team_members(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, member_id)
);

create table if not exists public.team_chat_message_stars (
  message_id uuid not null references public.team_chat_messages(id) on delete cascade,
  member_id uuid not null references public.team_members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, member_id)
);

create table if not exists public.team_chat_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.team_chat_messages(id) on delete cascade,
  reporter_id uuid not null references public.team_members(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.team_chat_reactions enable row level security;
alter table public.team_chat_message_stars enable row level security;
alter table public.team_chat_reports enable row level security;

drop policy if exists team_chat_reactions_select on public.team_chat_reactions;
create policy team_chat_reactions_select
  on public.team_chat_reactions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.team_chat_messages m
      where m.id = message_id
        and public.is_chat_member(m.chat_id)
    )
  );

grant select on public.team_chat_reactions to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.team_chat_reactions;
    exception
      when duplicate_object then null;
      when others then
        if sqlerrm ilike '%already member%' then null;
        else raise;
        end if;
    end;
  end if;
end $$;
