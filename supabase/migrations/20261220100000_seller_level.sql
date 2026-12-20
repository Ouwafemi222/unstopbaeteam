-- Fiverr seller level recorded on each account.
-- Run this once in the Supabase SQL editor.

alter table public.fiverr_accounts
  add column if not exists seller_level text;

alter table public.fiverr_accounts
  drop constraint if exists fiverr_accounts_seller_level_check;

alter table public.fiverr_accounts
  add constraint fiverr_accounts_seller_level_check
  check (
    seller_level is null
    or seller_level in ('new_seller', 'level_1', 'level_2', 'top_rated')
  );
