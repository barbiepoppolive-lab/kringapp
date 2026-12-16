create temp table _r (n serial, step text, got text, want text, ok boolean) on commit drop;
do $t$
declare adm uuid; off_no int; mem uuid; x jsonb; c0 int; c1 int; e text;
begin
  select coalesce((select s.user_id from public.kr6_staff s where s.role = 'admin' limit 1),
                  (select u.id from auth.users u join public.kr8_admin_emails a on a.email = lower(u.email) where u.email_confirmed_at is not null limit 1)) into adm;
  insert into _r(step, got, want, ok) values ('0 off members kept out', (select count(*) from public.kr8_promo_ok_members v join public.kr8_members m using (user_id) where m.promo_ok is false)::text, '0',
    not exists (select 1 from public.kr8_promo_ok_members v join public.kr8_members m using (user_id) where m.promo_ok is false));
  insert into _r(step, got, want, ok) values ('1 no-promo list = members who switched off', (select string_agg(member_no::text, ',' order by member_no) from public.kr8_no_promo_members), '98,656,759,876',
    (select string_agg(member_no::text, ',' order by member_no) from public.kr8_no_promo_members) = '98,656,759,876');
  select count(*) into c0 from public.kr8_promo_ok_members;
  select count(*) into c1 from public.kr8_members m where m.promo_ok is null and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id) and not public.kr8_is_test_member(m.user_id);
  insert into _r(step, got, want, ok) values ('2 everyone else covered (incl. ' || c1 || ' who never answered)', c0::text,
    (select count(*) from public.kr8_members m where m.promo_ok is not false and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id) and not public.kr8_is_test_member(m.user_id))::text,
    c0 = (select count(*) from public.kr8_members m where m.promo_ok is not false and not coalesce(m.ghost, false) and not public.kr8_is_team(m.user_id) and not public.kr8_is_test_member(m.user_id)) and c1 > 0
    and exists (select 1 from public.kr8_promo_ok_members v join public.kr8_members m using (user_id) where m.promo_ok is null));
  -- anon / plain member refused
  perform set_config('request.jwt.claims', '', true);
  begin perform public.kr8_admin_set_no_promo('67b9aad4-6677-4d78-85a2-f6f53d53fbe2', true); e := 'ran'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('3 no sign-in refused', e, 'unauthenticated', e = 'unauthenticated');
  perform set_config('request.jwt.claims', json_build_object('sub', '67b9aad4-6677-4d78-85a2-f6f53d53fbe2', 'role', 'authenticated')::text, true);
  begin perform public.kr8_admin_set_no_promo('67b9aad4-6677-4d78-85a2-f6f53d53fbe2', true); e := 'ran'; exception when others then e := sqlerrm; end;
  insert into _r(step, got, want, ok) values ('4 member refused', e, 'KR8_FORBIDDEN', e = 'KR8_FORBIDDEN');
  insert into _r(step, got, want, ok) values ('5 grants', concat_ws(',', has_function_privilege('anon', 'public.kr8_admin_set_no_promo(uuid,boolean)', 'execute'), has_table_privilege('authenticated', 'public.kr8_no_promo_members', 'select')), 'false,false',
    not has_function_privilege('anon', 'public.kr8_admin_set_no_promo(uuid,boolean)', 'execute') and not has_table_privilege('authenticated', 'public.kr8_no_promo_members', 'select'));
  -- admin flips a real member out and back in
  insert into _r(step, got, want, ok) values ('6 admin found', coalesce(adm::text, 'none'), 'an admin', adm is not null);
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  select v.user_id into mem from public.kr8_promo_ok_members v order by v.member_no limit 1;
  x := public.kr8_admin_set_no_promo(mem, true);
  insert into _r(step, got, want, ok) values ('7 exclude', x::text || ' in_ok=' || exists (select 1 from public.kr8_promo_ok_members where user_id = mem) || ' in_no=' || exists (select 1 from public.kr8_no_promo_members where user_id = mem),
    'no_promo true, in_ok=false, in_no=true', (x ->> 'no_promo')::boolean and not exists (select 1 from public.kr8_promo_ok_members where user_id = mem) and exists (select 1 from public.kr8_no_promo_members where user_id = mem));
  -- agreeing to the Terms again never switches an excluded member back on
  insert into _r(step, got, want, ok) values ('8 logged as admin', (select source || '/' || kind from public.kr8_terms_log where user_id = mem order by id desc limit 1), 'admin/promo_off',
    (select source || '/' || kind from public.kr8_terms_log where user_id = mem order by id desc limit 1) = 'admin/promo_off');
  x := public.kr8_admin_set_no_promo(mem, false);
  insert into _r(step, got, want, ok) values ('9 include again', x::text, 'no_promo false', not (x ->> 'no_promo')::boolean and exists (select 1 from public.kr8_promo_ok_members where user_id = mem));
  insert into _r(step, got, want, ok) values ('10 admin list', jsonb_array_length(public.kr8_admin_no_promo_members())::text, '4', jsonb_array_length(public.kr8_admin_no_promo_members()) = 4);
end $t$;
select json_agg(json_build_object('step', step, 'ok', ok, 'got', got, 'want', want) order by n) res from _r;
