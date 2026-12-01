-- Remember when a team member was last in the app, for the chat "last seen" line.
-- Run this once in the Supabase SQL editor.

alter table public.team_members
  add column if not exists last_seen_at timestamptz;
