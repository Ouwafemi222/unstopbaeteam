-- Let a signed-in team member publish and read live activity.
-- Run this once in the Supabase SQL editor if live pop-ups stay silent.

alter table public.team_live_events enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'team_live_events'
      and policyname = 'live events select'
  ) then
    create policy "live events select"
    on public.team_live_events
    for select
    to authenticated
    using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'team_live_events'
      and policyname = 'live events insert'
  ) then
    create policy "live events insert"
    on public.team_live_events
    for insert
    to authenticated
    with check (created_by = auth.uid());
  end if;
end $$;

grant select, insert on public.team_live_events to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.team_live_events;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
