-- m321 tests (after m321, revamp on, inside begin ... rollback). Raises on the first failure.
do $t$
declare A uuid; B uuid; fr uuid[]; w0 timestamptz := (date '2026-12-14')::timestamp at time zone 'Asia/Bangkok';
  wPrev timestamptz := (date '2026-12-07')::timestamp at time zone 'Asia/Bangkok';
  d0 timestamptz := (date '2026-12-14')::timestamp at time zone 'Asia/Bangkok'; i int; p1 int; p2 int; n int; s record;
  bk constant text := 'Asia/Bangkok';
begin
  select array_agg(user_id) into fr from (select m.user_id from public.kr8_members m where public.kr8_is_test_member(m.user_id) order by m.member_no limit 2) q;
  A := fr[1]; B := fr[2];
  if B is null then raise exception 'M321_TESTS need 2 test members'; end if;
  select array_agg(user_id) into fr from (select m.user_id from public.kr8_members m where m.user_id not in (A, B) order by m.member_no limit 9) q;
  if array_length(fr, 1) < 9 then raise exception 'M321_TESTS need 9 other members'; end if;
  -- A: 4 friends join Mon 14 Dec 10:00, open Kring 14, 15, 16 -> active on the 16th
  for i in 1..4 loop
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (A, 20, 'invite', fr[i]::text, (date '2026-12-14' + time '10:00') at time zone bk);
    insert into public.kr8_task_days (member_id, day, opened_at) values (fr[i], date '2026-12-14', (date '2026-12-14' + time '10:05') at time zone bk),
      (fr[i], date '2026-12-15', (date '2026-12-15' + time '09:00') at time zone bk), (fr[i], date '2026-12-16', (date '2026-12-16' + time '09:00') at time zone bk)
      on conflict do nothing;
  end loop;
  -- A: friend 9 joined Thu 10 Dec, active on Sat 12 Dec (last week) -> counts for the week of 7 Dec only
  insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (A, 20, 'invite', fr[9]::text, (date '2026-12-10' + time '10:00') at time zone bk);
  insert into public.kr8_task_days (member_id, day, opened_at) values (fr[9], date '2026-12-11', (date '2026-12-11' + time '09:00') at time zone bk),
    (fr[9], date '2026-12-12', (date '2026-12-12' + time '09:00') at time zone bk), (fr[9], date '2026-12-15', (date '2026-12-15' + time '09:00') at time zone bk) on conflict do nothing;
  -- B: 4 friends, the 4th has only 2 days
  for i in 5..8 loop
    insert into public.kr8_rings_ledger (member_id, delta, reason, ref_id, created_at) values (B, 20, 'invite', fr[i]::text, (date '2026-12-14' + time '11:00') at time zone bk);
    insert into public.kr8_task_days (member_id, day, opened_at) values (fr[i], date '2026-12-14', (date '2026-12-14' + time '11:05') at time zone bk),
      (fr[i], date '2026-12-15', (date '2026-12-15' + time '09:00') at time zone bk) on conflict do nothing;
    if i < 8 then insert into public.kr8_task_days (member_id, day, opened_at) values (fr[i], date '2026-12-17', (date '2026-12-17' + time '09:00') at time zone bk) on conflict do nothing; end if;
  end loop;

  n := public.kr8_week_friends(A, w0);
  if n <> 4 then raise exception 'M321_TESTS A should have 4 active friends this week, got %', n; end if;
  if not public.kr8_week_qualifies(50, n, 50, w0) then raise exception 'M321_TESTS 50 Rings + 4 active friends did not qualify'; end if;
  n := public.kr8_week_friends(B, w0);
  if n <> 3 then raise exception 'M321_TESTS B (one friend on day 2) should have 3, got %', n; end if;
  if public.kr8_week_qualifies(50, n, 50, w0) then raise exception 'M321_TESTS 4 friends with one on day 2 qualified'; end if;
  if public.kr8_week_friends(A, wPrev) <> 1 then raise exception 'M321_TESTS last week should count the friend active on 12 Dec'; end if;
  -- weekly points: B gets 3 x 25 now, 4 x 25 once the 4th friend opens Kring on a 3rd day
  select coalesce((select friends from public.kr8_rv5_scores(w0, w0 + interval '7 days', true) where member_id = B), 0) into p1;
  insert into public.kr8_task_days (member_id, day, opened_at) values (fr[8], date '2026-12-18', (date '2026-12-18' + time '09:00') at time zone bk) on conflict do nothing;
  select coalesce((select friends from public.kr8_rv5_scores(w0, w0 + interval '7 days', true) where member_id = B), 0) into p2;
  if p1 <> 3 or p2 <> 4 then raise exception 'M321_TESTS weekly friend points: day 2 adds 0, day 3 adds one friend (got % -> %)', p1, p2; end if;
  select * into s from public.kr8_rv5_scores(w0, w0 + interval '7 days', true) where member_id = A;
  if s.friends <> 4 then raise exception 'M321_TESTS A weekly friends should be 4 (the friend counted last week does not count again), got %', s.friends; end if;
  -- daily board: +25 at the face check that day (all 4 of A's friends joined on the 14th)
  select * into s from public.kr8_rv5_scores(d0, d0 + interval '1 day', true) where member_id = A;
  if s.friends <> 4 or s.pts < 4 * public.kr8_rcfg('rv5_pts_friend', 25) then raise exception 'M321_TESTS daily board should count 4 friends at the face check, got % (% pts)', s.friends, s.pts; end if;
  if (public.kr8_rv_rules()->'rv5'->>'active_days')::int <> 3 then raise exception 'M321_TESTS rules feed has no active_days'; end if;
  if position('friends_pending' in pg_get_functiondef('public.kr8_gate_me()'::regprocedure)) = 0 then raise exception 'M321_TESTS gate_me not patched'; end if;
  raise notice 'M321_TESTS_OK';
end $t$;
select 'M321_TESTS_OK' as m321;
