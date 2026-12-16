-- m303 UNDO · removes the This or That reveal. The app falls back to kr8_tot_public and the usual first hello by itself (no deploy
-- needed). The kr8-twin-blur robot skips the quality step when kr8_twin_blur_q_todo is gone.
begin;
drop function if exists public.kr8_tot_hello_target(text);
drop function if exists public.kr8_tot_reveal();
drop function if exists public.kr8_tot_reveal_pool();
drop trigger if exists kr8_twin_blur_q_reset on public.kr8_twin_blur;
drop function if exists public.kr8_twin_blur_q_reset();
drop function if exists public.kr8_twin_blur_q_todo(integer);
drop function if exists public.kr8_twin_blur_q_set(uuid, text, real);
alter table public.kr8_twin_blur drop column if exists q;
commit;
