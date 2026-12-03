-- UNDO m297
begin;
drop trigger if exists kr8_twin_hello_ding on public.kr8_threads;
drop function if exists public.kr8_twin_hello_ding_trg();
drop function if exists public.kr8_tot_public();
commit;
