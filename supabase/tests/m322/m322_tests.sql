-- m322 tests (after m322, inside begin ... rollback). Raises on the first failure.
do $t$
declare A uuid; B uuid; V uuid; X uuid; fr uuid[]; w0 timestamptz := (date '2026-12-14')::timestamp at time zone 'Asia/Bangkok';
  w1 timestamptz := (date '2026-12-21')::timestamp at time zone 'Asia/Bangkok'; i int; n int; p1 int; p2 int; s record; j jsonb; r jsonb; found_x boolean := false;
  bk constant text := 'Asia/Bangkok'; today date := public.kr8_bkk_day();
begin
  select array_agg(user_id) into fr from (select m.user_id from public.kr8_members m where public.kr8_is_test_member(m.user_id) order by m.member_no limit 2) q;
  A := fr[1]; B := fr[2];
  if B is null then raise exception 'M322_TESTS need 2 test members'; end if;
  select array_agg(user_id) into fr from (select m.user_id from public.kr8_members m where m.user_id not in (A, B) order by m.member_no limit 10) q;
  -- A: friends 1-4 invited Mon 14 Dec and complete the Daily set on 14, 15, 17 Dec -> 4 active friends that week
  for i in 1..4 loop
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (A, 20, 'invite', fr[i]::text, (date '2026-12-14' + time '10:00') at time zone bk);
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values
      (fr[i], 3, 'daily_set', 'day:2026-12-14', (date '2026-12-14' + time '20:00') at time zone bk),
      (fr[i], 3, 'daily_set', 'day:2026-12-15', (date '2026-12-15' + time '20:00') at time zone bk),
      (fr[i], 3, 'daily_set', 'day:2026-12-17', (date '2026-12-17' + time '20:00') at time zone bk) on conflict do nothing;
  end loop;
  -- B: friend 5: 2 task days + 2 open-only days (kr8_task_days) -> not active
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (B, 20, 'invite', fr[5]::text, (date '2026-12-14' + time '10:00') at time zone bk);
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values
    (fr[5], 3, 'daily_set', 'day:2026-12-14', (date '2026-12-14' + time '20:00') at time zone bk),
    (fr[5], 3, 'daily_set', 'day:2026-12-16', (date '2026-12-16' + time '20:00') at time zone bk) on conflict do nothing;
  insert into public.kr8_task_days (member_id, day, opened_at) values (fr[5], date '2026-12-18', (date '2026-12-18' + time '09:00') at time zone bk),
    (fr[5], date '2026-12-19', (date '2026-12-19' + time '09:00') at time zone bk) on conflict do nothing;
  -- B: friend 6: task days Sat 19 + Sun 20 (week of 14) and Mon 21 (next week) -> split over two weeks, counts in neither
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (B, 20, 'invite', fr[6]::text, (date '2026-12-18' + time '10:00') at time zone bk);
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values
    (fr[6], 3, 'daily_set', 'day:2026-12-19', (date '2026-12-19' + time '20:00') at time zone bk),
    (fr[6], 3, 'daily_set', 'day:2026-12-20', (date '2026-12-20' + time '20:00') at time zone bk),
    (fr[6], 3, 'daily_set', 'day:2026-12-21', (date '2026-12-21' + time '20:00') at time zone bk) on conflict do nothing;

  n := public.kr8_week_friends(A, w0);
  if n <> 4 then raise exception 'M322_TESTS 3 task days in the week should count: A has %, want 4', n; end if;
  if not public.kr8_week_qualifies(50, n, 50, w0) then raise exception 'M322_TESTS 50 Rings + 4 active friends did not qualify'; end if;
  if public.kr8_week_friends(B, w0) <> 0 then raise exception 'M322_TESTS 2 task days + open-only days / split weeks counted (week 14): %', public.kr8_week_friends(B, w0); end if;
  if public.kr8_week_friends(B, w1) <> 0 then raise exception 'M322_TESTS split weeks counted in week 21: %', public.kr8_week_friends(B, w1); end if;
  if public.kr8_week_friends(A, w1) <> 0 then raise exception 'M322_TESTS spill-over: A friends counted again in week 21 without new task days'; end if;
  -- friend 6 (joined 18 Dec) does 3 task days in week 21: joined last week -> never counts again
  for i in 1..1 loop
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values
      (fr[6], 3, 'daily_set', 'day:2026-12-22', (date '2026-12-22' + time '20:00') at time zone bk),
      (fr[6], 3, 'daily_set', 'day:2026-12-23', (date '2026-12-23' + time '20:00') at time zone bk) on conflict do nothing;
  end loop;
  if public.kr8_week_friends(B, w1) <> 0 then raise exception 'M322_TESTS a friend who joined last week counted in week 21 (new friends only): %', public.kr8_week_friends(B, w1); end if;
  select coalesce((select friends from public.kr8_rv5_scores(w1, w1 + interval '7 days', true) where member_id = B), 0) into p1;
  if p1 <> 0 then raise exception 'M322_TESTS weekly +25 for a friend from last week: %', p1; end if;
  -- a friend who joins in week 21 and does 3 task days there counts in week 21
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (B, 20, 'invite', fr[7]::text, (date '2026-12-21' + time '10:00') at time zone bk);
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values
    (fr[7], 3, 'daily_set', 'day:2026-12-21', (date '2026-12-21' + time '20:00') at time zone bk),
    (fr[7], 3, 'daily_set', 'day:2026-12-22', (date '2026-12-22' + time '20:00') at time zone bk),
    (fr[7], 3, 'daily_set', 'day:2026-12-24', (date '2026-12-24' + time '20:00') at time zone bk) on conflict do nothing;
  if public.kr8_week_friends(B, w1) <> 1 then raise exception 'M322_TESTS a new friend in week 21 with 3 task days should count: %', public.kr8_week_friends(B, w1); end if;
  -- weekly points: +25 per active friend at activation; daily window keeps +25 at the face check
  select * into s from public.kr8_rv5_scores(w0, w0 + interval '7 days', true) where member_id = A;
  if coalesce(s.friends, 0) <> 4 then raise exception 'M322_TESTS A weekly friend points: % friends', s.friends; end if;
  select coalesce((select friends from public.kr8_rv5_scores(w0, (date '2026-12-17' + time '12:00') at time zone bk, true) where member_id = A), 0) into p1;
  if p1 <> 0 then raise exception 'M322_TESTS before the 3rd task day the weekly board gave % friends', p1; end if;
  select coalesce((select friends from public.kr8_rv5_scores(w0, w0 + interval '1 day', true) where member_id = A), 0) into p2;
  if p2 <> 4 then raise exception 'M322_TESTS daily window should count 4 friends at the face check, got %', p2; end if;

  -- B. daily list: a member with Rings today but 0 points shows after the point-earners, with rt
  select m.user_id into V from public.kr8_members m where public.kr8_is_test_member(m.user_id) and coalesce(m.verified, false) and not m.ghost order by m.member_no limit 1;
  select m.user_id into X from public.kr8_members m where public.kr8_is_test_member(m.user_id) and coalesce(m.verified, false) and not m.ghost
     and m.user_id <> V and not public.kr8_is_team(m.user_id) and not public.kr8_minor_held(m.user_id)
     and not exists (select 1 from public.kr8_rv_race(today, true, null) r where r.member_id = m.user_id) order by m.member_no limit 1;
  if V is not null and X is not null and public.kr8_rv_day(today) then
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (X, 7, 'daily_set', 'day:' || today, now()) on conflict do nothing;
    perform set_config('request.jwt.claim.sub', V::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', V, 'role', 'authenticated')::text, true);
    j := public.kr8_race_today();
    if coalesce((j->>'on')::boolean, false) then
      n := (select count(*) from public.kr8_rv_race(today, true, null));
      for r in select * from jsonb_array_elements(j->'rows') loop
        if (r->'member'->>'id')::uuid = X then found_x := true;
          if (r->>'rank')::int <= n or (r->>'rt')::int < 7 or (r->>'thb')::int <> 0 then raise exception 'M322_TESTS rings-only row wrong: %', r; end if; end if;
      end loop;
      if not found_x then raise exception 'M322_TESTS member with Rings today missing from the daily list (% rows)', jsonb_array_length(j->'rows'); end if;
      raise notice 'M322 daily list rows: %', jsonb_array_length(j->'rows');
    else raise notice 'M322 daily list skipped (board off for the viewer)'; end if;
    perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '', true);
  else raise notice 'M322 daily list skipped (no viewer / no rv day)'; end if;
  if position('coalesce(rt.n, 0) desc' in pg_get_functiondef('public.kr8_rv_race(date,boolean,timestamptz)'::regprocedure)) = 0 then raise exception 'M322_TESTS race order not patched'; end if;
  raise notice 'M322_TESTS_OK';
end $t$;
select 'M322_TESTS_OK' as m322;
