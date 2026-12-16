-- UNDO Deals tab LIVE release (4 Dec 2026). ONE transaction. Fails (changes nothing) if any 'trip_booking' Rings exist: ask the founder before touching the ledger.
begin;
-- m294
drop function if exists public.kr8_my_trip_rings();
drop function if exists public.kr8_trip_booking_award(text, text);
delete from public.kr8_rings_config where key = 'trip_booking_rings';
alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place','likes_50','friend_join','friend_welcome','checkin','streak','react3','weekly_top','reel_removed','claim','invite','invite_welcome','task','ask_open','ask_award','daily_top','daily_climb','invite_post','twin_reveal','hello_reply']));
-- m290
drop function if exists public.kr8_locals_picks();
-- m289
drop function if exists public.kr8_trip_dates_clear();
drop function if exists public.kr8_trip_dates_get();
drop function if exists public.kr8_trip_dates_set(date, date);
drop table if exists public.kr8_trip_dates;
-- m288 (coupons)
drop function if exists public.kr8_coupons_upsert(jsonb);
drop function if exists public.kr8_coupons_active();
drop view if exists public.kr8_coupons_active;
drop table if exists public.kr8_coupons;
commit;
