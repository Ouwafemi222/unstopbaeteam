-- Order screenshots, and let signed-in members open them.
-- Run this once in the Supabase SQL editor.

alter table public.orders_received
  add column if not exists screenshot_path text;

drop policy if exists "order shots insert" on storage.objects;
create policy "order shots insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'attachments'
  and split_part(name, '/', 1) = 'orders'
);

drop policy if exists "order shots select" on storage.objects;
create policy "order shots select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'attachments'
  and split_part(name, '/', 1) = 'orders'
);
