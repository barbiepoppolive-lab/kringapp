-- UNDO m304 (5 Dec): removes the visitor People list. The app falls back to its "Couldn't load people · Try again / Join" state.
drop function if exists public.kr8_people_peek(text, text, text, text, int, int, boolean, text, text[], uuid[]);
