-- UNDO m310: the Treasure tab falls back to initials and the curated list (v5TreasurePicks returns null).
begin;
drop function if exists public.kr8_treasure_picks(uuid[]);
commit;
