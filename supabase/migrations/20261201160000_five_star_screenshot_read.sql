-- Let signed-in members open 5-star screenshots they upload.
-- Run this once in the Supabase SQL editor.

drop policy if exists "five star shots insert" on storage.objects;
create policy "five star shots insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'attachments'
  and split_part(name, '/', 1) = 'five-stars'
);

drop policy if exists "five star shots select" on storage.objects;
create policy "five star shots select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'attachments'
  and split_part(name, '/', 1) = 'five-stars'
);
