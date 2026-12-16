-- m439 (15 Dec, founder: "Make level as 200 for level 1"). NOT APPLIED: waits for the founder's yes.
-- New ladder: Lv 0 = 0-199 lifetime Rings, Lv 1 = 200, Lv 2 = 1,000, Lv 3 = 2,000, then +1,000 per level, Lv 50 = 49,000 (max).
-- Same rule as src/v8/levels9.ts levelOf(). kr8_my_level() returns this as 'level' (the app computes its own level from 'lifetime').
-- Grants unchanged (CREATE OR REPLACE keeps them). Undo: m439_level_ladder_200_UNDO.sql
create or replace function public.kr8_level_from(p_lifetime integer)
 returns integer
 language sql
 immutable
as $function$
  select case
    when greatest(coalesce(p_lifetime, 0), 0) < 200 then 0
    when p_lifetime < 1000 then 1
    else least(50, p_lifetime / 1000 + 1)
  end::int
$function$;
