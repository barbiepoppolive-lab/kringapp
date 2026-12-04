-- m305 UNDO · removes the visitor board peek. The visitor Me orb then shows the prize + countdown with locked seats (no deploy needed).
begin;
drop function if exists public.kr8_board_peek();
commit;
