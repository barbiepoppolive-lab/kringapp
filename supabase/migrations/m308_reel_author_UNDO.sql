-- UNDO m308 (5 Dec): the app falls back to the small card built from the Reel itself (name, area, languages; Say hi → sign in).
drop function if exists public.kr8_reel_author(uuid);
