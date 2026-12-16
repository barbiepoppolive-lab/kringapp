-- m320 tests (after m320, with revamp_7dec = 1 and rv5_on = 1, inside begin ... rollback). Raises on the first failure.
do $t$ declare w0 timestamptz := to_timestamp(public.kr8_rcfg('rv5_from', 1796576400)); old timestamptz := w0 - interval '7 days'; d text; A uuid; n int;
begin
  if not public.kr8_rv5_week(w0) then raise exception 'M320_TESTS rv5 week is off (run after revamp_go)'; end if;
  if public.kr8_week_qualifies(50, 3, 50, w0) then raise exception 'M320_TESTS 50 Rings + 3 friends qualified'; end if;
  if not public.kr8_week_qualifies(50, 4, 50, w0) then raise exception 'M320_TESTS 50 Rings + 4 friends did not qualify'; end if;
  if public.kr8_week_qualifies(49, 9, 50, w0) then raise exception 'M320_TESTS 49 Rings qualified'; end if;
  if not public.kr8_week_qualifies(50, 0, 50, old) then raise exception 'M320_TESTS a week before rv5 needs friends'; end if;
  select m.user_id into A from public.kr8_members m where public.kr8_is_test_member(m.user_id) order by m.member_no limit 1;
  n := public.kr8_week_friends(A, w0); if n is null then raise exception 'M320_TESTS friends count null'; end if;
  d := pg_get_functiondef('public.kr8_close_week(date,boolean)'::regprocedure);
  if position('kr8_week_qualifies(r.rings, public.kr8_week_friends(r.member_id, w0), flr, w0)' in d) = 0 then raise exception 'M320_TESTS close not patched'; end if;
  if (public.kr8_rv_rules()->'rv5'->>'min_friends')::int <> 4 then raise exception 'M320_TESTS rules feed has no min_friends'; end if;
  d := pg_get_functiondef('public.kr8_gate_me()'::regprocedure);
  if position('''friends_week''' in d) = 0 then raise exception 'M320_TESTS gate_me not patched'; end if;
  raise notice 'M320_TESTS_OK';
end $t$;
select 'M320_TESTS_OK' as m320;
