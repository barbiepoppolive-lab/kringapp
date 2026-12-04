-- UNDO m291 (release2-4dec). Removes any duo Rings already given (the reason list cannot keep them), then the table and functions.
begin;
delete from public.kr8_rings_ledger where reason = 'duo';
drop function if exists public.kr8_duo_as_inviter(); drop function if exists public.kr8_duo_mine(); drop function if exists public.kr8_duo_touch();
drop function if exists public.kr8_duo_view(public.kr8_duo_streaks);
-- kr8_duo_inviter_of is KEPT: it was already live before m291 and kr8_first_hello_target uses it (release2 review)
drop table if exists public.kr8_duo_streaks; delete from public.kr8_rings_config where key in ('duo_rings', 'duo_inviter_week_max');
alter table public.kr8_rings_ledger drop constraint if exists kr8_rings_ledger_reason_check;
alter table public.kr8_rings_ledger add constraint kr8_rings_ledger_reason_check check (reason = any (array['reel_place','likes_50','friend_join','friend_welcome','checkin','streak','react3','weekly_top','reel_removed','claim','invite','invite_welcome','task','ask_open','ask_award','daily_top','daily_climb','invite_post','twin_reveal','hello_reply','trip_booking']));
commit;
