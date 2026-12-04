-- m303 UNDO · removes the This or That reveal functions. The app falls back to kr8_tot_public by itself (no deploy needed).
begin;
drop function if exists public.kr8_tot_reveal();
drop function if exists public.kr8_tot_reveal_pool();
commit;
