-- m294 (3 Dec): cashback split C, decision 146. FILE ONLY, NOT APPLIED (test site only; apply after the founder says go).
-- One third of Kring's commission to the traveller (cashback), one third to the member who invited the traveller, one third kept by Kring.
-- Paid only after the partner confirms the booking (status 'confirmed'), and only on programmes that allow it (CASHBACK_RULES.md: Kiwitaxi today).
-- Replaces m288's "traveller gets half". Needs m288 first.
begin;

alter table public.kr8_cashback add column if not exists inviter_user_id uuid;      -- who invited the traveller (null = nobody: that third stays with Kring)
alter table public.kr8_cashback drop column if exists cashback_thb;
alter table public.kr8_cashback add column cashback_thb numeric(12, 2) generated always as (round(commission_thb / 3, 2)) stored;                                   -- traveller's third
alter table public.kr8_cashback add column if not exists inviter_thb numeric(12, 2) generated always as (case when inviter_user_id is null then 0 else round(commission_thb / 3, 2) end) stored;   -- inviter's third
alter table public.kr8_cashback add column if not exists kring_thb numeric(12, 2) generated always as (commission_thb - round(commission_thb / 3, 2) - (case when inviter_user_id is null then 0 else round(commission_thb / 3, 2) end)) stored;   -- Kring keeps the rest
create index if not exists kr8_cashback_inviter_ix on public.kr8_cashback (inviter_user_id, status);

-- the member's own totals: as traveller (existing keys) and as inviter (friends_pending_thb = their third of friends' bookings the partner has not confirmed yet)
create or replace function public.kr8_my_cashback()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select jsonb_build_object(
    'pending_thb',   coalesce(sum(cashback_thb) filter (where user_id is not distinct from auth.uid() and status = 'pending'), 0),
    'confirmed_thb', coalesce(sum(cashback_thb) filter (where user_id is not distinct from auth.uid() and status = 'confirmed'), 0),
    'paid_thb',      coalesce(sum(cashback_thb) filter (where user_id is not distinct from auth.uid() and status = 'paid'), 0),
    'bookings',      count(*) filter (where user_id is not distinct from auth.uid()),
    'friends_pending_thb',   coalesce(sum(inviter_thb) filter (where inviter_user_id is not distinct from auth.uid() and status = 'pending'), 0),
    'friends_confirmed_thb', coalesce(sum(inviter_thb) filter (where inviter_user_id is not distinct from auth.uid() and status = 'confirmed'), 0),
    'friends_paid_thb',      coalesce(sum(inviter_thb) filter (where inviter_user_id is not distinct from auth.uid() and status = 'paid'), 0))
    into r from public.kr8_cashback where user_id is not distinct from auth.uid() or inviter_user_id is not distinct from auth.uid();
  return r;
end $function$;
revoke execute on function public.kr8_my_cashback() from public, anon;
grant execute on function public.kr8_my_cashback() to authenticated;

commit;
