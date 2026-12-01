-- Store the exact stars a buyer left, including 4.7, and let the whole team read them.
-- Run this once in the Supabase SQL editor.

alter table public.five_star_reviews
  add column if not exists star_rating numeric(2,1);

alter table public.five_star_reviews
  drop constraint if exists five_star_reviews_star_rating_check;

alter table public.five_star_reviews
  add constraint five_star_reviews_star_rating_check
  check (star_rating is null or (star_rating >= 1 and star_rating <= 5));

drop policy if exists five_star_reviews_team_read on public.five_star_reviews;
create policy five_star_reviews_team_read
  on public.five_star_reviews
  for select
  to authenticated
  using (true);
