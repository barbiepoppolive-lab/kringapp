-- m323 tests (after m323, inside begin ... rollback)
do $t$
declare u uuid; pid uuid; n int;
begin
  if not exists (select 1 from pg_trigger where tgname = 'kr8_ask_tr_posts' and tgrelid = 'public.kr8_posts'::regclass) then raise exception 'M323_TESTS no kr8_ask_tr_posts trigger'; end if;
  if position('''s''' in pg_get_functiondef('public.kr8_ask_tr_on_save()'::regprocedure)) = 0 then raise exception 'M323_TESTS on_save has no Soi branch'; end if;
  if (select value from public.kr8_translate_config where key = 'soi_daily_total') is null then raise exception 'M323_TESTS no soi_daily_total'; end if;
  select m.user_id into u from public.kr8_members m where public.kr8_is_test_member(m.user_id) order by m.member_no limit 1;
  -- saving a Soi post never fails because of translation (the call is async and swallowed on error)
  insert into public.kr8_posts (author, kind, area, body, status) values (u, 'soi', 'Bangkok', 'วันนี้ใส่เสื้อสีเหลืองไปทำงาน', 'approved') returning id into pid;
  insert into public.kr8_ask_tr (kind, ref, target, src, body_hash, text, provider) values ('s', pid, 'en', 'th', 'x', 'Wore a yellow shirt to work today', 'test');
  select count(*) into n from public.kr8_ask_tr where kind = 's' and ref = pid;
  if n <> 1 then raise exception 'M323_TESTS kind s row not stored'; end if;
  raise notice 'M323_TESTS_OK';
end $t$;
select 'M323_TESTS_OK' as m323;
