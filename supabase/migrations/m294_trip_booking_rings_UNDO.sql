-- UNDO m294. Rings already awarded as 'trip_booking' must be deleted first (the ledger is append-only: ask before touching it).
begin;
drop function if exists public.kr8_my_trip_rings();
drop function if exists public.kr8_trip_booking_award(text, text);
delete from public.kr8_rings_config where key = 'trip_booking_rings';
alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place','likes_50','friend_join','friend_welcome','checkin','streak','react3','weekly_top','reel_removed','claim','invite','invite_welcome','task','ask_open','ask_award','daily_top','daily_climb','invite_post','twin_reveal','hello_reply','duo']));
-- m288's kr8_my_cashback and cashback_thb are not restored here: re-run the m288 statements if ever needed.
commit;
