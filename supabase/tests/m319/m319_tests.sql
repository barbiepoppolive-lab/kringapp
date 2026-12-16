-- m319 tests: run AFTER m319 inside begin ... rollback (the dry run does this). Raises on the first failure.
-- 130 -> 100 paid (30 kept) · 170 -> 150 paid (20 kept) · 90 -> nothing · running twice pays once · the Sunday run pays the rest next week.
do $t$
declare A uuid; B uuid; C uuid; d date := date '2026-12-13'; j jsonb; n int; s text := '';
begin
  update public.kr8_members m set verified = true, ghost = false where public.kr8_is_test_member(m.user_id);
  select string_agg(user_id, ',') into s from (select m.user_id::text from public.kr8_members m
    where public.kr8_is_test_member(m.user_id) and public.kr8_rv_ok_member(m.user_id) order by m.member_no limit 3) q;
  A := (string_to_array(s, ','))[1]::uuid; B := (string_to_array(s, ','))[2]::uuid; C := (string_to_array(s, ','))[3]::uuid;
  if C is null then raise exception 'M319_TESTS need 3 test members'; end if;
  s := '';
  if not (public.kr8_rv_ok_member(A) and public.kr8_rv_ok_member(B)) then raise exception 'M319_TESTS test members are not ok members'; end if;
  delete from public.kr8_saved_ledger where member_id in (A, B, C);
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, is_test) values (A, 130, 'adjust', true), (B, 170, 'adjust', true), (C, 90, 'adjust', true);

  j := public.kr8_saved_pay(A, d);
  if (j->>'paid')::int <> 100 or public.kr8_saved_balance_of(A) <> 30 then raise exception 'M319_TESTS 130: %', j; end if;
  if (select kind || ':' || status || ':' || amount_thb from public.kr8_prizes where id = (j->>'prize_id')::uuid) <> 'saved:won:100' then raise exception 'M319_TESTS prize row: %', j; end if;
  s := s || '130->100 keep 30 ok; ';
  j := public.kr8_saved_pay(A, d);
  select count(*) into n from public.kr8_saved_ledger where member_id = A and kind = 'cashout' and day = d;
  if (j->>'paid')::int <> 0 or n <> 1 or public.kr8_saved_balance_of(A) <> 30 then raise exception 'M319_TESTS twice: % rows %', j, n; end if;
  s := s || 'twice pays once ok; ';
  j := public.kr8_saved_pay(B, d);
  if (j->>'paid')::int <> 150 or public.kr8_saved_balance_of(B) <> 20 then raise exception 'M319_TESTS 170: %', j; end if;
  s := s || '170->150 keep 20 ok; ';
  j := public.kr8_saved_pay(C, d);
  if (j->>'paid')::int <> 0 or public.kr8_saved_balance_of(C) <> 90 then raise exception 'M319_TESTS 90: %', j; end if;
  s := s || '90->0 ok; ';
  j := public.kr8_saved_payout_run(true, d);
  if (j->>'paid_thb')::int <> 0 then raise exception 'M319_TESTS run again same Sunday paid: %', j; end if;
  insert into public.kr8_saved_ledger (member_id, delta_thb, kind, day, rank, is_test) values (A, 60, 'race', d + 1, 1, true), (C, 30, 'race', d + 1, 2, true);
  j := public.kr8_saved_payout_run(true, d + 7);   -- A: 30 + 60 = 90 (not yet) · C: 90 + 30 = 120 -> 100, keeps 20
  if (j->>'paid_thb')::int <> 100 or public.kr8_saved_balance_of(A) <> 90 or public.kr8_saved_balance_of(C) <> 20 then raise exception 'M319_TESTS next Sunday: %', j; end if;
  j := public.kr8_saved_payout_run(true, d + 7);
  if (j->>'paid_thb')::int <> 0 then raise exception 'M319_TESTS next Sunday twice: %', j; end if;
  s := s || 'Sunday run carries the rest and runs once ok; ';
  if not exists (select 1 from cron.job where jobname = 'kr8_saved_payout' and schedule = '9 17 * * 0') then raise exception 'M319_TESTS no Sunday job'; end if;
  if has_function_privilege('anon', 'public.kr8_saved_pay(uuid,date)', 'execute') or has_function_privilege('authenticated', 'public.kr8_saved_payout_run(boolean,date)', 'execute') then
    raise exception 'M319_TESTS payout functions are callable by the app'; end if;
  raise notice 'M319_TESTS_OK %', s;
end $t$;
select 'M319_TESTS_OK' as m319;
