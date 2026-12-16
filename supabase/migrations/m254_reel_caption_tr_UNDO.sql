-- UNDO m254: forget caption / comment translations and allow only the Ask BKK + profile kinds again
delete from public.kr8_ask_tr where kind in ('r','c');
alter table public.kr8_ask_tr drop constraint kr8_ask_tr_kind_check;
alter table public.kr8_ask_tr add constraint kr8_ask_tr_kind_check check (kind = any (array['q','qd','a','b','o']));
