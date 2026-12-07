-- m323_soi_translate_UNDO.sql: back to before m323 (Soi posts no longer translated; stored kind 's' rows removed).
begin;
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

delete from public.kr8_ask_tr where kind = 's';
alter table public.kr8_ask_tr drop constraint kr8_ask_tr_kind_check;
alter table public.kr8_ask_tr add constraint kr8_ask_tr_kind_check check (kind = any (array['q','qd','a','b','o','r','c']));
delete from public.kr8_translate_config where key = 'soi_daily_total';
commit;
