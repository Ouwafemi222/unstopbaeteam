-- Keep deleted chat messages so a super admin can still read them.
-- Run this once in the Supabase SQL editor.

alter table public.team_chat_messages
  add column if not exists deleted_at timestamptz;
