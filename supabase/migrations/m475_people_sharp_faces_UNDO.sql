-- undo m475: every signed-out card gets the small copy again (body goes back to md5 0ac4cbde66a3f49a0f9b651853e1c963)
do $p$ declare d text; a text; b text; e text; f text; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kr8_people_peek' and pronamespace = 'public'::regnamespace;
  a := E'  select m.user_id, m.first_name,\n         case when m.user_id = any(have) then null when auth.uid() is null then coalesce(m.photo_thumb, m.photo) else m.photo end,\n';
  b := E'  select z.user_id, z.first_name,\n         case when z.user_id = any(have) then null when auth.uid() is null and (off > 0 or z.rn > 12) then coalesce(z.photo_thumb, z.photo) else z.photo end,   -- m475: the first 12 faces are sharp\n         z.area, z.langs, z.who, z.ok, z.ints, z.gen, z.fresh from (select y.*, row_number() over () rn from (\n  select m.user_id, m.first_name, m.photo, m.photo_thumb,\n';
  e := '   limit lim offset off;';
  f := '   limit lim offset off) y(user_id, first_name, photo, photo_thumb, area, langs, who, ok, ints, gen, fresh)) z order by z.rn;';
  if position(b in d) = 0 or position(f in d) = 0 then raise exception 'm475 undo: lines not found'; end if;
  execute replace(replace(d, f, e), b, a);
end $p$;
