-- UNDO m295 (Deals traveller tools). FILE ONLY.
begin;
drop function if exists public.kr8_scam_reports_live();
drop function if exists public.kr8_scam_confirm(uuid);
drop function if exists public.kr8_scam_report(text, text);
drop function if exists public.kr8_price_checks_recent();
drop function if exists public.kr8_price_vote(uuid, boolean);
drop function if exists public.kr8_price_check_ask(text, text, integer, text);
drop function if exists public.kr8_event_going_list(text[]);
drop function if exists public.kr8_event_going_set(text, boolean);
drop table if exists public.kr8_scam_confirms;
drop table if exists public.kr8_scam_reports;
drop table if exists public.kr8_price_votes;
drop table if exists public.kr8_price_checks;
drop table if exists public.kr8_event_going;
drop function if exists public.kr8_m295_clean(text);
commit;
