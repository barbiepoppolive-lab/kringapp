-- UNDO m434: back to level = floor(lifetime / 1000), Lv 0 to 50 (exact definition before m434).
create or replace function public.kr8_level_from(p_lifetime integer)
 returns integer
 language sql
 immutable
as $function$ select least(50, greatest(coalesce(p_lifetime, 0), 0) / 1000)::int $function$;
