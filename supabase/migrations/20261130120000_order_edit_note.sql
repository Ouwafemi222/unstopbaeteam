-- Super admin can correct an order and leave a note for Top earner.
-- Run this once in the Supabase SQL editor.

alter table public.orders_received
  add column if not exists edit_note text,
  add column if not exists edited_at timestamptz,
  add column if not exists edited_by uuid;
