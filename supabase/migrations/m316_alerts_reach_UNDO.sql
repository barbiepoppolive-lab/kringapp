-- m316 UNDO: drops the two read-only helpers (the app falls back to this phone's own push state; no data is lost).
begin;
drop function if exists public.kr8_admin_reach(int);
drop function if exists public.kr8_reach_me();
commit;
