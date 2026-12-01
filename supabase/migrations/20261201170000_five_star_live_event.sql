-- Let a 5-star record travel on the live team stream.
-- Safe if the kind column is plain text. If this errors because kind is an enum,
-- the site still announces the pop using the existing account kind.

do $$
declare
  r record;
begin
  for r in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'team_live_events'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%kind%'
  loop
    execute format('alter table public.team_live_events drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.team_live_events
  drop constraint if exists team_live_events_kind_check;

alter table public.team_live_events
  add constraint team_live_events_kind_check
  check (kind in ('message', 'account', 'order', 'five_star'));
