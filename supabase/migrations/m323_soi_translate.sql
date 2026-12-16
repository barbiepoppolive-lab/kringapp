-- m323 (round 22, 7 Dec 2026, founder: "Soi shows Thai to English-mode members"). NOT APPLIED. Undo: m323_soi_translate_UNDO.sql.
-- Soi is auto-translated the same way as Ask BKK (kr8_ask_tr + kr8-ask-translate + the 10-minute kr8_ask_tr_sweep):
--   * Thread posts = new kind 's' (kr8_posts kind soi), translated both ways on save (this trigger) and by the sweep.
--   * Thread replies are Reel comments (kind 'c') and Soi Questions are Ask BKK posts / answers (q, qd, a): already translated.
--   * The prompt and fortune come from kr8_soi_prompts prompt_en / fortune_en (no translation needed).
--   * Cheap: each text once per target language, cached in kr8_ask_tr; Soi has its own daily cap (soi_daily_total = 400) inside the
--     overall ask_daily_total. Needs the kr8-ask-translate edge function update (kind 's'; kr8-ask-translate_soi.diff). No secrets here:
--     kr8_ask_tr_call reads the robot key from the vault as before.
begin;
alter table public.kr8_ask_tr drop constraint kr8_ask_tr_kind_check;
alter table public.kr8_ask_tr add constraint kr8_ask_tr_kind_check check (kind = any (array['q','qd','a','b','o','r','c','s']));
insert into public.kr8_translate_config (key, value, note) values
  ('soi_daily_total', 400, 'm323: most NEW Soi Thread post translations in a day (inside ask_daily_total); each text is translated once and kept')
on conflict (key) do nothing;

CREATE OR REPLACE FUNCTION public.kr8_ask_tr_on_save()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare items jsonb := '[]'::jsonb;
begin
  if tg_table_name = 'kr8_ask_answers' then
    if coalesce(new.hidden, false) or coalesce(btrim(new.body), '') = '' then return new; end if;
    if tg_op = 'UPDATE' and new.body is not distinct from old.body and new.hidden is not distinct from old.hidden then return new; end if;
    items := jsonb_build_array(jsonb_build_object('kind', 'a', 'id', new.id));
  elsif tg_table_name = 'kr8_posts' and new.kind = 'soi' then
    -- m323: a Soi Thread post is translated both ways the moment it is saved (kind s); the 10-minute sweep catches the rest
    if new.status is distinct from 'approved' or coalesce(new.hidden, false) or coalesce(btrim(new.body), '') = '' then return new; end if;
    if tg_op = 'UPDATE' and new.body is not distinct from old.body then return new; end if;
    items := jsonb_build_array(jsonb_build_object('kind', 's', 'id', new.id));
  elsif tg_table_name = 'kr8_posts' then
    if new.kind is distinct from 'ask' then return new; end if;
    if coalesce(btrim(new.body), '') <> '' and (tg_op = 'INSERT' or new.body is distinct from old.body) then
      items := items || jsonb_build_array(jsonb_build_object('kind', 'q', 'id', new.id)); end if;
    if coalesce(btrim(new.ask_details), '') <> '' and (tg_op = 'INSERT' or new.ask_details is distinct from old.ask_details) then
      items := items || jsonb_build_array(jsonb_build_object('kind', 'qd', 'id', new.id)); end if;
  elsif tg_table_name = 'kr8_members' then
    if coalesce(btrim(new.bio), '') = '' or (tg_op = 'UPDATE' and new.bio is not distinct from old.bio) then return new; end if;
    items := jsonb_build_array(jsonb_build_object('kind', 'b', 'id', new.user_id));
  end if;
  if jsonb_array_length(items) > 0 then
    perform public.kr8_ask_tr_call(jsonb_build_object('items', items, 'target', 'en'));
  end if;
  return new;
exception when others then return new;
end $function$;

-- the existing kr8_ask_tr_posts trigger fires on insert / body edits of every kr8_posts row and now also handles kind soi
commit;
