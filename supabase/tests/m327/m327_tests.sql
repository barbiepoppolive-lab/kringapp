do $t$
declare A uuid; fr uuid[]; j jsonb; e jsonb; i int;
begin
  select m.user_id into A from public.kr8_members m where public.kr8_is_test_member(m.user_id) order by m.member_no limit 1;
  select array_agg(user_id) into fr from (select m.user_id from public.kr8_members m where m.user_id <> A order by m.member_no desc limit 6) q;
  for i in 1..6 loop insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id) values (A, 20, 'invite', fr[i]::text) on conflict do nothing; end loop;
  perform set_config('request.jwt.claim.sub', A::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', A, 'role', 'authenticated')::text, true);
  j := public.kr8_board_friends();
  select x into e from jsonb_array_elements(j->'rows') x where (x->>'user_id')::uuid = A;
  if e is null then raise exception 'M327_TESTS no row for the inviter'; end if;
  if (e->>'n')::int <> 6 then raise exception 'M327_TESTS n should count all 6 new friends (no cap), got %', e->>'n'; end if;
  if jsonb_array_length(e->'friends') > 3 then raise exception 'M327_TESTS more than 3 photos'; end if;
  if (e->>'stayed') is null then raise exception 'M327_TESTS no stayed count'; end if;
  raise notice 'M327_TESTS_OK';
end $t$;
