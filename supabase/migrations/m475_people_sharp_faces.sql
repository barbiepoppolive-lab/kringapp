-- m475 (24 Dec 2026, founder yes 15:40 IST): signed-out visitors saw blurry faces on People, because every card got the ~90 px copy (photo_thumb).
-- Now the first 12 cards of the first page carry the full photo (~17-43 KB each); the rest keep the small copy, so the list still opens fast.
-- Same people, same order, same columns, signed-in members unchanged. Dry run 24 Dec: 0 row differences, 664 -> 807 KB, time 444 -> 417 ms (best of 5).
-- The list is numbered AFTER the limit: a window function over the whole ordering made the call slower. Undo: m475_people_sharp_faces_UNDO.sql
do $g$ begin
  if (select md5(prosrc) from pg_proc where proname = 'kr8_people_peek' and pronamespace = 'public'::regnamespace) is distinct from '0ac4cbde66a3f49a0f9b651853e1c963' then raise exception 'm475: kr8_people_peek changed since this file was written, stop'; end if;
end $g$;
do $p$ declare d text; a text; b text; e text; f text; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kr8_people_peek' and pronamespace = 'public'::regnamespace;
  a := E'  select m.user_id, m.first_name,\n         case when m.user_id = any(have) then null when auth.uid() is null then coalesce(m.photo_thumb, m.photo) else m.photo end,\n';
  b := E'  select z.user_id, z.first_name,\n         case when z.user_id = any(have) then null when auth.uid() is null and (off > 0 or z.rn > 12) then coalesce(z.photo_thumb, z.photo) else z.photo end,   -- m475: the first 12 faces are sharp\n         z.area, z.langs, z.who, z.ok, z.ints, z.gen, z.fresh from (select y.*, row_number() over () rn from (\n  select m.user_id, m.first_name, m.photo, m.photo_thumb,\n';
  e := '   limit lim offset off;';
  f := '   limit lim offset off) y(user_id, first_name, photo, photo_thumb, area, langs, who, ok, ints, gen, fresh)) z order by z.rn;';
  if position(a in d) = 0 or position(e in d) = 0 then raise exception 'm475: lines not found'; end if;
  execute replace(replace(d, a, b), e, f);
end $p$;
