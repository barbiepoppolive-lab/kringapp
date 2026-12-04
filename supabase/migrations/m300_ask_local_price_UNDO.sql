-- UNDO for m300_ask_local_price.sql. The hellos already sent stay in members' chats (they are normal chats).
begin;
drop function if exists public.kr8_ask_local_price(text, text);
drop table if exists public.kr8_ask_local;
delete from public.kr8_rings_config where key in ('ask_local_n', 'ask_local_day', 'ask_local_per_local_day');
commit;
