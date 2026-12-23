-- UNDO m471: the guest Today list is removed; guests see the board without the events tile again. Members are not touched.
begin;
drop function if exists public.kr8_today_list_guest(text);
commit;
