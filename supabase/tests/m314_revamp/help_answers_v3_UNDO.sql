-- help_answers_v3_UNDO.sql · puts the help-bot answers (public.ob_kb) back to their 6 Dec text from kr8_help_kb_backup_7dec.
-- Run together with m314_UNDO.sql if the revamp is rolled back. One transaction. Rows that help_answers_v3.sql added are removed.
begin;
do $$ begin
  if to_regclass('public.kr8_help_kb_backup_7dec') is null then raise exception 'help_answers_v3_UNDO: no backup table (help_answers_v3.sql never ran)'; end if;
end $$;
update public.ob_kb o set value_text = b.value_text, lang = b.lang, updated_at = now()
  from public.kr8_help_kb_backup_7dec b where b.key = o.key and b.existed;
delete from public.ob_kb o using public.kr8_help_kb_backup_7dec b where b.key = o.key and not b.existed;
select key, left(value_text, 90) from public.ob_kb where key in (select key from public.kr8_help_kb_backup_7dec) order by key;
commit;
