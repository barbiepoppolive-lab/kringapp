-- UNDO m294: back to m288 (traveller gets half; no inviter share). Only safe while no inviter rows exist.
begin;
alter table public.kr8_cashback drop column if exists kring_thb;
alter table public.kr8_cashback drop column if exists inviter_thb;
alter table public.kr8_cashback drop column if exists cashback_thb;
alter table public.kr8_cashback add column cashback_thb numeric(12, 2) generated always as (round(commission_thb * 0.5, 2)) stored;
drop index if exists public.kr8_cashback_inviter_ix;
alter table public.kr8_cashback drop column if exists inviter_user_id;
create or replace function public.kr8_my_cashback()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select jsonb_build_object(
    'pending_thb',   coalesce(sum(cashback_thb) filter (where status = 'pending'), 0),
    'confirmed_thb', coalesce(sum(cashback_thb) filter (where status = 'confirmed'), 0),
    'paid_thb',      coalesce(sum(cashback_thb) filter (where status = 'paid'), 0),
    'bookings',      count(*))
    into r from public.kr8_cashback where user_id is not distinct from auth.uid();
  return r;
end $function$;
revoke execute on function public.kr8_my_cashback() from public, anon;
grant execute on function public.kr8_my_cashback() to authenticated;
commit;
