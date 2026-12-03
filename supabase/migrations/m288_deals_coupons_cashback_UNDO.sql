-- UNDO for m288 (drops the new objects only; nothing else is touched)
begin;
drop function if exists public.kr8_my_cashback();
drop table if exists public.kr8_cashback;
drop function if exists public.kr8_coupons_upsert(jsonb);
drop function if exists public.kr8_coupons_active();
drop view if exists public.kr8_coupons_active;
drop table if exists public.kr8_coupons;
commit;
